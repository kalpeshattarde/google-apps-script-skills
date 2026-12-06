# Component catalog

Generated from `catalog/src/components.mjs` (verified 2026-10-17). 107 components. Open the visual browser at [previews/index.html](../previews/index.html).

Implementation types: **native** = Native Apps Script / Google Workspace feature; **custom** = Custom HTML/CSS/JS in HTML Service (this kit); **library** = Needs an external JavaScript library; **backend** = Needs a separate backend or service; **unsupported** = Not supported in Apps Script.

## Layout & navigation

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Responsive application shell](#app-shell) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/web-app.html) |
| [Collapsible side navigation](#collapsible-side-nav) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Tabs & sub-navigation](#tabs-subnav) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/portals/customer-portal.html) |
| [Breadcrumbs](#breadcrumbs) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Single-page routing with history](#spa-hash-router) | custom | sidebar: **limited** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Mobile navigation drawer](#mobile-navigation) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Navigation by role (page shell)](#role-navigation) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/page-shell.html) |
| [Cards, panels & split layouts](#cards-grid-layout) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-kpi.html) |
| [Loading, empty & error states](#ui-states) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Sheets/Docs sidebar tool](#sheets-sidebar) | native | sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no** | [open](../mockups/navigation/sheets-sidebar.html) |
| [Skills command center & button panel](#skills-panel) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/skills-panel.html) |
| [Modal & modeless dialogs](#sheets-modal-dialog) | native | sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no** | [open](../mockups/navigation/sheets-sidebar.html) |
| [Custom spreadsheet menu](#custom-menu) | native | sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no** | [open](../mockups/navigation/sheets-sidebar.html) |
| [Native alert, prompt & toast](#native-alert-prompt-toast) | native | sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no** | [open](../mockups/navigation/sheets-sidebar.html) |

### <a id="app-shell"></a>Responsive application shell

Sidebar navigation, sticky header and content area that collapses to a drawer on phones.

**Problem:** Multi-screen internal tools need consistent navigation instead of a tangle of separate dialogs.

**UX:** Left nav with sections, collapse to icons on desktop, hamburger drawer on mobile, skip link, current page highlighted.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Web apps with 3+ screens
- Admin panels and portals

**Avoid when**
- Sidebars (300 px) — use a single column
- One-screen tools

**Apps Script services:** HtmlService, google.script.history (web apps)

**Server functions**
- `doGet(e)`
- `include(filename)`
- `renderPage_(file, title, boot)`

**Client techniques**
- CSS grid layout
- Collapsible nav persisted in localStorage
- Focus management on route change
- Skip link

**Files:** `WebApp.gs`, `Index.html`, `App.html`, `UiKit.html`

**Connect to data**
- Use templates/frontend/Index.html as the shell; its views live in App.html (VIEWS: one render function per view).
- Add a view to VIEWS and a link to the navigation; views switch client-side.

**Make it production-ready**
- Keep data loading per view (async after render)
- Read deep links from e.parameter in doGet

**Limitations**
- Sidebars and dialogs have no address bar; history APIs are for web apps only.

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- Template scriptlets run before HTML is sent — keep them light.

**Mockup:** [mockups/navigation/web-app.html](../mockups/navigation/web-app.html)

**Mappings:** [web-app-page](ui-mapping.md#web-app-page), [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history) · [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices)

---

### <a id="collapsible-side-nav"></a>Collapsible side navigation

Grouped navigation links that collapse to icons and become an off-canvas drawer on small screens.

**Problem:** Keeps many destinations reachable without crowding the content.

**UX:** Section headings, icons, active state with aria-current, tooltips when collapsed.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- 5–25 destinations

**Avoid when**
- 2–4 destinations (use tabs)

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- aria-current="page"
- localStorage (try/catch) for collapsed state
- Off-canvas drawer below 860 px

**Files:** `Index.html`, `UiKit.html`

**Connect to data**
- Copy the .app / .app-sidebar markup from the mockup shell.

**Make it production-ready**
- Hide links the role cannot use, but still enforce on the server

**Limitations**
- localStorage may be unavailable in the sandboxed iframe; UI.storage fails silently.

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions)

---

### <a id="tabs-subnav"></a>Tabs & sub-navigation

ARIA tabs that switch panels; in web apps the tab can be part of the route.

**Problem:** Splits a dense screen into focused sections without new pages.

**UX:** role=tablist/tab/tabpanel, arrow-key navigation, selected underline.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- 2–6 peer sections

**Avoid when**
- Sequential steps (use a wizard)

**Apps Script services:** HtmlService

**Server functions**
- `google.script.history.push (optional)`

**Client techniques**
- aria-selected
- Roving tabindex
- Arrow keys

**Files:** `UiKit.html`

**Connect to data**
- Load each tab’s data on first activation.

**Make it production-ready**
- Remember the last tab per user if useful (UserProperties or localStorage)

**Limitations**
- —

**Security**
- —

**Performance**
- Lazy-load tab data

**Mockup:** [mockups/portals/customer-portal.html](../mockups/portals/customer-portal.html)

**Mappings:** [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [ARIA APG: Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

---

### <a id="breadcrumbs"></a>Breadcrumbs

Shows where a view sits in the hierarchy with links to parents.

**Problem:** Users get lost in nested records (Projects › Project › Task).

**UX:** Ordered list with separators; last item aria-current="page".

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Nested routes

**Avoid when**
- Flat apps

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- <ol class="breadcrumbs">
- Router-driven

**Files:** `Index.html`

**Connect to data**
- Build crumbs from the current route.

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history)

---

### <a id="spa-hash-router"></a>Single-page routing with history

Views switch without reloading; Back/Forward and deep links work in web apps.

**Problem:** Multi-page feel inside one HtmlService page.

**UX:** URL fragment changes per view; focus moves to the new view.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Web apps with several views

**Avoid when**
- Sidebars/dialogs (keep state in memory)

**Apps Script services:** google.script.history, google.script.url

**Server functions**
- `google.script.history.push(state, params, hash)`
- `google.script.history.setChangeHandler(fn)`
- `google.script.url.getLocation(cb)`

**Client techniques**
- Router abstraction with location.hash fallback

**Files:** `Index.html`, `Router.html`

**Connect to data**
- Use the Router object from the app-shell mockup; it switches to google.script.history automatically inside Apps Script.

**Make it production-ready**
- Pass the initial route from doGet via the boot JSON

**Limitations**
- Your page runs inside an iframe; window.location is not the address bar.
- Not recommended for apps embedded in Google Sites.

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history) · [google.script.url reference](https://developers.google.com/apps-script/guides/html/reference/url)

---

### <a id="mobile-navigation"></a>Mobile navigation drawer

Hamburger button opens the nav as an overlay drawer on phones.

**Problem:** Desktop sidebars waste phone screen width.

**UX:** Overlay with backdrop, closes on outside tap.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Web apps used on phones

**Avoid when**
- Sheets sidebars (desktop only)

**Apps Script services:** HtmlService

**Server functions**
- `HtmlOutput.addMetaTag('viewport', 'width=device-width, initial-scale=1')`

**Client techniques**
- CSS transform drawer
- Backdrop click to close

**Files:** `WebApp.gs`, `UiKit.html`

**Connect to data**
- Set the viewport meta tag via addMetaTag — meta tags inside HTML files are ignored.

**Make it production-ready**
- —

**Limitations**
- Editor sidebars/dialogs are not available in the Sheets mobile apps.

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [web-app-page](ui-mapping.md#web-app-page)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

---

### <a id="role-navigation"></a>Navigation by role (page shell)

The shell around every generated page: a menu of the pages this person may open, a header with the bell and the account menu, and the sign-in screen for app accounts.

**Problem:** A menu written by hand shows pages people can't open or misses new ones, and every page needs the same header and sign-in behaviour.

**UX:** Sections with icons and the current page marked; collapsible on desktop, a drawer on phones; an account menu (change password, sign out) for app accounts; "No access to this page" when an account's role is too low.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Apps made of separate pages (KIT_PAGES)
- Apps with several roles or with app accounts

**Avoid when**
- A single-page app (Index.html switches its own views)
- Sidebars and dialogs

**Apps Script services:** HtmlService

**Server functions**
- `doGet(e) → pageBoot_({ page, minRole }, ctx)`
- `navPages_(ctx)`
- `api('auth.me' | 'auth.login' | 'auth.logout')`

**Client techniques**
- KitShell.mount({ active, title })
- KitShell.url(name) / KitShell.go(name)
- KitShell.user()
- UI.signIn holds page calls until signed in

**Files:** `AppShell.html`, `WebApp.gs`, `KitPages.gs`, `modules/Accounts.gs`, `UiKit.html`

**Connect to data**
- Include it after UiKit (<?!= include('AppShell'); ?>) and call KitShell.mount({ active: boot.page, title })
- Give every KIT_PAGES entry a minRole, section and icon

**Make it production-ready**
- doGet refuses a page above the role (Google sign-in); with app accounts the shell shows "No access" after sign-in

**Limitations**
- The menu only hides pages; every route checks the role on the server
- Links open in the whole tab (target _top)

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- The menu comes with the page (boot data): no extra call

**Mockup:** [mockups/navigation/page-shell.html](../mockups/navigation/page-shell.html)

**Mappings:** [web-app-page](ui-mapping.md#web-app-page), [user-identity-roles](ui-mapping.md#user-identity-roles)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md), [31-password-sign-in.md](../recipes/31-password-sign-in.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates)

---

### <a id="cards-grid-layout"></a>Cards, panels & split layouts

Card containers in responsive grids (2/3/4 columns, 2:1 split) that stack on small screens.

**Problem:** Organizes dashboards and detail pages into scannable blocks.

**UX:** Header with title and actions, body, optional footer.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Dashboards, detail pages

**Avoid when**
- Dense tabular data (use tables)

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- .grid-2/3/4, .split
- Container stacking at 640/860/1100 px

**Files:** `UiKit.html`

**Connect to data**
- Use .card/.card-header/.card-body from UiKit.

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-kpi.html](../mockups/dashboards/dashboard-kpi.html)

**Mappings:** [kpi-cards](ui-mapping.md#kpi-cards)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices)

---

### <a id="ui-states"></a>Loading, empty & error states

Skeletons on first load, frame-preserving refresh, empty states with a next action, error states with retry.

**Problem:** Async google.script.run calls take 0.3–3 s; blank screens feel broken.

**UX:** Skeleton → content; refresh dims instead of flashing; errors show a reference id and Retry.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Every data view

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `handleRequest_() returns { ok:false, error:{ code, message } }`

**Client techniques**
- UI.skeletonRows
- UI.emptyState
- UI.errorState
- .is-refreshing
- aria-live

**Files:** `UiKit.html`

**Connect to data**
- Wrap every gasRun call: skeleton before, render on success, errorState on failure.

**Make it production-ready**
- Show the requestId so users can report errors

**Limitations**
- —

**Security**
- Do not show raw server exceptions to users (Api.gs hides unknown errors).

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [optimistic-update](ui-mapping.md#optimistic-update)

**Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md), [19-errors-logging.md](../recipes/19-errors-logging.md)

**Docs:** [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices) · [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run)

---

### <a id="sheets-sidebar"></a>Sheets/Docs sidebar tool

An HTML panel inside the editor that works on the active sheet or selection.

**Problem:** Users who live in Sheets want tools next to their data.

**UX:** ~300 px single column, compact controls, Close button, refresh-selection action.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no**

**Use when**
- Actions on selected rows
- Quick data entry

**Avoid when**
- Wide tables, dashboards
- Mobile users

**Apps Script services:** HtmlService, SpreadsheetApp.getUi()

**Server functions**
- `Ui.showSidebar(html)`
- `SpreadsheetApp.getActiveRange()`
- `google.script.host.close()`

**Client techniques**
- Single-column layout
- Refresh selection on demand

**Files:** `WebApp.gs (showSidebar)`, `Sidebar.html`

**Connect to data**
- Bind the script to the spreadsheet (Extensions → Apps Script).
- Add a menu item that calls showSidebar().

**Make it production-ready**
- Use spreadsheets.currentonly scope
- Keep onOpen fast

**Limitations**
- Sidebar width is fixed by Google (≈300 px).
- No selection-change events reach the sidebar.
- Desktop editors only.

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- Each action is an async execution

**Mockup:** [mockups/navigation/sheets-sidebar.html](../mockups/navigation/sheets-sidebar.html)

**Mappings:** [sidebar-in-sheets](ui-mapping.md#sidebar-in-sheets), [custom-menu](ui-mapping.md#custom-menu)

**Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [google.script.host reference](https://developers.google.com/apps-script/guides/html/reference/host)

---

### <a id="skills-panel"></a>Skills command center & button panel

Interactive button-wise control panel and agent prompt launcher segregating every kit skill across 9 use-wise categories; its data is generated from catalog/src/skills.mjs.

**Problem:** Developers and non-technical spreadsheet owners struggle to know which skill to load or how to prompt AI agents.

**UX:** Tabbed 9 use-wise categories, search filter, clickable skill buttons, slide-out inspector with 1-click agent prompt copy.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Fast skill discovery across 9 categories
- 1-click AI agent prompt generation in Sheets or web apps
- Quick-action shortcuts (setup, sync, copy links)

**Avoid when**
- Simple single-function scripts

**Apps Script services:** HtmlService, SpreadsheetApp, PropertiesService

**Server functions**
- `SkillPanel.open()`
- `openSkillsCommandCenter()`
- `apiSkillsGetCatalog()`

**Client techniques**
- Search filter
- Tab navigation
- 1-click prompt generator
- UI.copy

**Files:** `SkillPanel.gs`, `SkillPanel.html`, `SKILL-CATEGORIES.md`

**Connect to data**
- Include SkillPanel.gs and SkillPanel.html in the project; call openSkillsCommandCenter() from onOpen() menu.

**Make it production-ready**
- Open as modal dialog (980x680) or sidebar (300px) with full multi-account cookie immunity.

**Limitations**
- In-sheet sidebar is restricted to 300px; modal dialog provides full 980px canvas.

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- Catalog loads once in memory; prompts generated locally.

**Mockup:** [mockups/navigation/skills-panel.html](../mockups/navigation/skills-panel.html)

**Mappings:** [dialog-in-sheets](ui-mapping.md#dialog-in-sheets), [sidebar-in-sheets](ui-mapping.md#sidebar-in-sheets)

**Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices)

---

### <a id="sheets-modal-dialog"></a>Modal & modeless dialogs

Larger HTML UIs opened from the editor with a chosen width and height.

**Problem:** Forms and previews that do not fit a sidebar.

**UX:** Centered dialog with title; closes itself when done.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no**

**Use when**
- Wizards, previews, bigger forms inside Sheets

**Avoid when**
- Persistent tools (sidebar)

**Apps Script services:** HtmlService

**Server functions**
- `Ui.showModalDialog(html.setWidth(w).setHeight(h), title)`
- `Ui.showModelessDialog()`
- `google.script.host.setHeight()`

**Client techniques**
- google.script.host.close()

**Files:** `WebApp.gs (showDialog)`, `Dialog.html`

**Connect to data**
- Call showDialog() from a menu item.

**Make it production-ready**
- —

**Limitations**
- Only the user or the dialog can close it.
- Custom dialogs do not pause the server script.

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/sheets-sidebar.html](../mockups/navigation/sheets-sidebar.html)

**Mappings:** [dialog-in-sheets](ui-mapping.md#dialog-in-sheets)

**Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs)

---

### <a id="custom-menu"></a>Custom spreadsheet menu

A menu in the Sheets menu bar that runs your functions.

**Problem:** Gives non-technical users one obvious place to start automations.

**UX:** Native Google menu with items, separators and submenus.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no**

**Use when**
- Any bound script

**Avoid when**
- Web apps

**Apps Script services:** SpreadsheetApp.getUi()

**Server functions**
- `onOpen(e)`
- `Ui.createMenu(name).addItem(label, fn).addToUi()`

**Client techniques**
- —

**Files:** `WebApp.gs (onOpen)`

**Connect to data**
- Put onOpen in the bound project; reload the spreadsheet.

**Make it production-ready**
- Make every menu function idempotent

**Limitations**
- onOpen is a simple trigger: 30 s, no services needing authorization.
- Does not run for view-only users.

**Security**
- Menu functions are public and also callable via google.script.run from your pages — keep them harmless.

**Performance**
- —

**Mockup:** [mockups/navigation/sheets-sidebar.html](../mockups/navigation/sheets-sidebar.html)

**Mappings:** [custom-menu](ui-mapping.md#custom-menu)

**Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)

**Docs:** [Custom menus](https://developers.google.com/apps-script/guides/menus) · [Simple triggers](https://developers.google.com/apps-script/guides/triggers)

---

### <a id="native-alert-prompt-toast"></a>Native alert, prompt & toast

Built-in Sheets dialogs and the bottom-right toast — no HTML.

**Problem:** Quick confirmations and one-line inputs without building UI.

**UX:** Ui.alert (buttons), Ui.prompt (text input), Spreadsheet.toast (non-blocking).

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **no** · external: **no**

**Use when**
- Yes/No confirmations from menu functions

**Avoid when**
- Anything needing validation or layout

**Apps Script services:** SpreadsheetApp

**Server functions**
- `Ui.alert(title, prompt, Ui.ButtonSet.YES_NO)`
- `Ui.prompt(title)`
- `Spreadsheet.toast(msg, title, seconds)`

**Client techniques**
- —

**Files:** `Any .gs`

**Connect to data**
- Call from menu functions (not from triggers without a UI).

**Make it production-ready**
- —

**Limitations**
- alert/prompt pause the server script until answered.
- Toasts are Sheets-only.

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/sheets-sidebar.html](../mockups/navigation/sheets-sidebar.html)

**Mappings:** [dialog-in-sheets](ui-mapping.md#dialog-in-sheets)

**Recipes:** [04-menus-sidebars-dialogs.md](../recipes/04-menus-sidebars-dialogs.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs)

---

## Tables & records

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [CRUD data table](#crud-data-table) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Searchable & sortable table](#searchable-sortable-table) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Pagination & row selection](#pagination-row-selection) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Column visibility & saved views](#column-visibility-saved-views) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/advanced-search-filter.html) |
| [Advanced filter builder](#advanced-filter-builder) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/advanced-search-filter.html) |
| [Inline editing](#inline-editing) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Bulk actions bar](#bulk-actions) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Expandable rows & detail drawer](#record-detail-drawer) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [CSV import & export](#csv-import-export) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/file-upload-manager.html) |
| [Print layout](#print-layout) | custom | sidebar: **no** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/payment-tracker.html) |
| [Server-side pagination for large data](#server-side-pagination) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/advanced-search-filter.html) |
| [Records page from the schema](#records-page) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/tables/records-page.html) |

### <a id="crud-data-table"></a>CRUD data table

Server-paginated table with search, filters, sorting, inline edits, bulk actions, export and a validated create/edit drawer.

**Problem:** Teams manage customers/orders in a sheet but need a safer, friendlier editor.

**UX:** Toolbar (search, filter, columns, export), sortable headers, row selection with bulk bar, expandable rows, drawer form, stacked cards on phones.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Managing records in a Google Sheet
- Replacing direct sheet editing for non-technical staff

**Avoid when**
- Spreadsheet power users who need formulas
- Datasets beyond tens of thousands of rows (move to a database)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list' | 'records.create' | 'records.update' | 'records.delete' | 'records.bulkUpdate' | 'records.bulkDelete' | 'records.export')`
- `Db.query()`
- `Db.update(…, { expectedUpdatedAt })`

**Client techniques**
- gasRun() promise wrapper
- Debounced search + request sequence guard
- Optimistic inline edit with rollback
- UI.showFieldErrors
- .table-stack for mobile

**Files:** `Api.gs`, `Db.gs`, `Validate.gs`, `Schemas.gs`, `Index.html`, `UiKit.html`, `Customers.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Declare access rules per table
- Use soft delete (archivedAt)
- Keep page size ≤ 100

**Limitations**
- Full table read per call
- Human edits in the sheet are not locked

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).
- Enforce permissions on the server (Db.access_), not by hiding buttons.
- Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).

**Performance**
- One read + small writes per action
- Writes only changed cells (formulas preserved)

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [save-record](ui-mapping.md#save-record), [inline-edit](ui-mapping.md#inline-edit), [delete-record](ui-mapping.md#delete-record), [bulk-actions](ui-mapping.md#bulk-actions), [csv-export](ui-mapping.md#csv-export)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md), [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md), [09-locks-concurrency.md](../recipes/09-locks-concurrency.md)

**Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run)

---

### <a id="searchable-sortable-table"></a>Searchable & sortable table

Search box and clickable column headers with aria-sort.

**Problem:** Find records quickly without scrolling.

**UX:** Search filters rows; header click toggles asc/desc with an arrow.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Any list over ~20 rows

**Avoid when**
- —

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list', { table, query: { search, sort } })`

**Client techniques**
- <button class="th-sort" aria-sort>
- UI.debounce

**Files:** `Api.gs`, `Db.gs`, `Validate.gs`, `Schemas.gs`, `Index.html`, `UiKit.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Server-side search for private or large data

**Limitations**
- Substring search only

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- Debounce 200–300 ms

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [searchable-table](ui-mapping.md#searchable-table), [server-filter-pagination](ui-mapping.md#server-filter-pagination)

**Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)

**Docs:** [ARIA APG: Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)

---

### <a id="pagination-row-selection"></a>Pagination & row selection

Page size control, previous/next, “x–y of z”, row checkboxes with select-all-on-page.

**Problem:** Large lists stay fast and actionable.

**UX:** Footer pager; selected rows highlighted; selection survives page changes.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- More than one page of rows

**Avoid when**
- —

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list', { query: { page, pageSize } }) → { total, page, pages }`

**Client techniques**
- Set of selected ids
- aria-label per checkbox

**Files:** `Api.gs`, `Db.gs`, `Validate.gs`, `Schemas.gs`, `Index.html`, `UiKit.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Clamp pageSize server-side (Db caps at 500)

**Limitations**
- —

**Security**
- —

**Performance**
- Only one page crosses the wire

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [bulk-actions](ui-mapping.md#bulk-actions)

**Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)

**Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

---

### <a id="column-visibility-saved-views"></a>Column visibility & saved views

Users hide columns and save filter combinations as named views.

**Problem:** Different people need different slices of the same table.

**UX:** Columns menu with checkmarks; views dropdown; “Save view” dialog.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Wide tables, recurring filters

**Avoid when**
- —

**Apps Script services:** PropertiesService.getUserProperties() (cross-device)

**Server functions**
- `getUserProperties().setProperty("views", json)`

**Client techniques**
- localStorage (per browser)
- UI.menu

**Files:** `Search.html`

**Connect to data**
- Start with localStorage; move to UserProperties when users switch devices.

**Make it production-ready**
- —

**Limitations**
- UserProperties 9 KB per value
- "Execute as me" web apps store user properties for the owner, not the visitor

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/tables/advanced-search-filter.html](../mockups/tables/advanced-search-filter.html)

**Mappings:** [user-preferences](ui-mapping.md#user-preferences)

**Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)

**Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties)

---

### <a id="advanced-filter-builder"></a>Advanced filter builder

Field/operator/value rows (text, enum, number, date) compiled into the Db.query filter grammar.

**Problem:** Power users need precise queries without formulas.

**UX:** Filter rows with AND chips, live “query sent to server” preview, removable chips above results.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Large datasets with many attributes

**Avoid when**
- Simple lists (one search box is enough)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `filters: { status: ['Overdue'], amount: { gte: 7999 }, orderDate: { gte: '2026-09-01' } }`

**Client techniques**
- Typed operators
- Compile UI rows → query object

**Files:** `Db.gs (matches_)`, `Search.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Validate fields server-side (Db rejects unknown/hidden fields)

**Limitations**
- AND only (no OR groups) in Db.matches_

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- Full scan per query

**Mockup:** [mockups/tables/advanced-search-filter.html](../mockups/tables/advanced-search-filter.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination)

**Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)

**Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

---

### <a id="inline-editing"></a>Inline editing

Edit a cell in place; saves on blur/Enter; Escape cancels; rollback on failure.

**Problem:** Fast corrections without opening forms.

**UX:** Inputs look like text until hover/focus; success toast; conflict reload.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Single-field quick edits

**Avoid when**
- Multi-field changes (drawer form)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.update', { id, patch, expectedUpdatedAt })`

**Client techniques**
- Optimistic update
- Rollback on reject

**Files:** `Api.gs`, `Db.gs`, `Validate.gs`, `Schemas.gs`, `Index.html`, `UiKit.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- —

**Limitations**
- One execution per edit

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.
- Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).

**Performance**
- —

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [inline-edit](ui-mapping.md#inline-edit), [optimistic-update](ui-mapping.md#optimistic-update)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [Range](https://developers.google.com/apps-script/reference/spreadsheet/range)

---

### <a id="bulk-actions"></a>Bulk actions bar

When rows are selected, a bar offers Set status / Delete / Clear.

**Problem:** Avoids repeating the same edit dozens of times.

**UX:** Bar appears with count; destructive actions confirm.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Status changes, archiving

**Avoid when**
- Thousands of rows (use a job)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.bulkUpdate', { ids, patch })`
- `api('records.bulkDelete', { ids })`

**Client techniques**
- UI.confirm before delete

**Files:** `Api.gs`, `Db.gs`, `Validate.gs`, `Schemas.gs`, `Index.html`, `UiKit.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Cap ids per call (500)

**Limitations**
- —

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- One lock + one batched write

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [bulk-actions](ui-mapping.md#bulk-actions)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="record-detail-drawer"></a>Expandable rows & detail drawer

Expand a row inline or open a side drawer with details and actions.

**Problem:** Shows secondary info without leaving the list.

**UX:** Chevron expands; drawer with focus trap, Esc to close.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Records with notes/history

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `api('records.get', { table, id })`

**Client techniques**
- UI.drawer (focus trap)
- aria-expanded

**Files:** `UiKit.html`

**Connect to data**
- Load details on open if the list payload is slim.

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [searchable-table](ui-mapping.md#searchable-table)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

---

### <a id="csv-import-export"></a>CSV import & export

Import with column mapping, validation preview and per-row errors; export the current query as CSV.

**Problem:** Moving data in and out of the app without manual copy-paste.

**UX:** Map columns → preview (bad cells highlighted) → import → error report; Export button downloads a file.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Onboarding data, bulk updates

**Avoid when**
- Recurring syncs (schedule an API pull)

**Apps Script services:** SpreadsheetApp, Utilities

**Server functions**
- `api('records.import', { table, rows, offset })`
- `api('records.export', { table, query })`
- `Utilities.parseCsv()`

**Client techniques**
- RFC 4180 parser in the browser
- UI.download (BOM for Excel)

**Files:** `Db.gs (importRows, toCsv_)`, `Uploads.html`

**Connect to data**
- Send ≤500 rows per call; loop chunks client-side.

**Make it production-ready**
- Re-validate everything server-side

**Limitations**
- Export capped at 500 rows per call in this kit

**Security**
- CSV injection: prefix cells starting with = + - @
- Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).

**Performance**
- One write per 500-row chunk

**Mockup:** [mockups/forms/file-upload-manager.html](../mockups/forms/file-upload-manager.html)

**Mappings:** [csv-import](ui-mapping.md#csv-import), [csv-export](ui-mapping.md#csv-export)

**Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)

**Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [OWASP: CSV injection](https://owasp.org/www-community/attacks/CSV_Injection)

---

### <a id="print-layout"></a>Print layout

Print CSS that hides chrome and keeps cards together.

**Problem:** People still print invoices and reports.

**UX:** Print button → clean document.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **no** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Receipts, reports

**Avoid when**
- Official documents (generate PDFs)

**Apps Script services:** HtmlService

**Server functions**
- `window.print()`

**Client techniques**
- @media print

**Files:** `UiKit.html`

**Connect to data**
- Add .no-print to controls.

**Make it production-ready**
- —

**Limitations**
- Awkward from a sidebar

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/business/payment-tracker.html](../mockups/business/payment-tracker.html)

**Mappings:** [print-layout](ui-mapping.md#print-layout)

**Recipes:** [15-pdf-reports.md](../recipes/15-pdf-reports.md)

**Docs:** [HTML Service overview](https://developers.google.com/apps-script/guides/html)

---

### <a id="server-side-pagination"></a>Server-side pagination for large data

Only one page of results crosses the wire; totals and pages come from the server.

**Problem:** Keeps the UI fast and data private on big sheets.

**UX:** Pager shows “1–20 of 2,400”.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- 1,000+ rows or row-level privacy

**Avoid when**
- —

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `Db.query(table, { page, pageSize })`

**Client techniques**
- Request counter to drop stale responses

**Files:** `Db.gs`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Pre-aggregate for dashboards

**Limitations**
- Full scan per call

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- Fine to tens of thousands of rows

**Mockup:** [mockups/tables/advanced-search-filter.html](../mockups/tables/advanced-search-filter.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [large-data](ui-mapping.md#large-data)

**Recipes:** [03-server-side-pagination-filtering.md](../recipes/03-server-side-pagination-filtering.md)

**Docs:** [Extending Google Sheets](https://developers.google.com/apps-script/guides/sheets)

---

### <a id="records-page"></a>Records page from the schema

One page for any table in Schemas.gs: search, a filter, pages of 25 records as a list or as cards, a form built from the field rules, links to other tables by name, CSV export.

**Problem:** Every new table needs a list and a form; one hand-made page per table repeats the same code and falls behind the schema.

**UX:** Toolbar (search, a filter on the first choice field, count), list or cards, a ⋯ menu per record (edit and archive, or view for read-only people), a drawer form with errors next to the fields, pager.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Own tables of a generated app (create-app adds the page)
- Admin screens for simple tables

**Avoid when**
- Screens with their own workflow (approvals, a board) — build a page from a mockup
- Sheets sidebars (300 px)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.schema', { table }) → Db.describe`
- `api('records.list' | 'records.options' | 'records.create' | 'records.update' | 'records.delete' | 'records.export')`

**Client techniques**
- Columns from list: true fields, else the first five
- Form controls by field type
- Link picker that searches on the server
- Sequence guard on every list call

**Files:** `RecordsPage.html`, `AppShell.html`, `UiKit.html`, `Api.gs`, `Db.gs`, `Schemas.gs`, `KitPages.gs (KIT_PAGES entry)`

**Connect to data**
- Add a KIT_PAGES entry { file: 'RecordsPage', table: 'WorkOrders', title, section, icon, minRole } — create-app writes it for own tables
- view: 'cards' in that entry shows the records as cards

**Make it production-ready**
- Give the table an access block
- Mark list columns (list: true) and the naming field (title)
- Add an archivedAt field to archive instead of deleting

**Limitations**
- Export: the first 500 matching rows
- Reads the whole table per call, like records.list

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).
- Enforce permissions on the server (Db.access_), not by hiding buttons.
- Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).

**Performance**
- One records.list call per page of rows; one records.options call per linked table

**Mockup:** [mockups/tables/records-page.html](../mockups/tables/records-page.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [save-record](ui-mapping.md#save-record), [delete-record](ui-mapping.md#delete-record), [csv-export](ui-mapping.md#csv-export)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md), [32-new-app-from-blueprint.md](../recipes/32-new-app-from-blueprint.md)

**Docs:** [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run)

---

## Forms & data entry

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Validated form](#simple-validated-form) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Multi-step wizard](#multi-step-wizard) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Conditional fields & sections](#conditional-fields) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Searchable select (combobox)](#searchable-select) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Date, time & range inputs](#date-time-inputs) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/reports/report-builder.html) |
| [File upload dropzone](#file-upload-dropzone) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/file-upload-manager.html) |
| [Image library & picture links](#image-library) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/image-library.html) |
| [Repeatable field groups](#repeatable-field-groups) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Review & confirmation screen](#review-confirmation) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Draft autosave & resume](#draft-autosave) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Schema-driven form builder](#dynamic-form-builder) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/forms/dynamic-form-builder.html) |
| [Google Forms + onFormSubmit](#google-forms-integration) | native | sidebar: **no** · dialog: **no** · webapp: **no** · external: **no** | limitation |

### <a id="simple-validated-form"></a>Validated form

A form with labels, help text, required markers, client checks and server field errors.

**Problem:** Bad data in the sheet breaks automations later.

**UX:** Inline errors under fields, focus moves to the first error, busy submit button.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Any data entry

**Avoid when**
- —

**Apps Script services:** HtmlService, Validate.gs

**Server functions**
- `api('records.create', { table, record })`
- `Validate.record(schema, input, { mode })`

**Client techniques**
- UI.formData
- UI.showFieldErrors
- UI.busy

**Files:** `Validate.gs`, `Api.gs`, `Form.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Server validation is the authority

**Limitations**
- —

**Security**
- Untrusted text is stored with a leading apostrophe when it starts with = + - @ (formula injection).
- Unknown fields are dropped (no mass assignment).

**Performance**
- —

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)

**Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

---

### <a id="multi-step-wizard"></a>Multi-step wizard

Steps with progress, per-step validation, review screen and server errors that jump to the right step.

**Problem:** Long forms overwhelm users and get abandoned.

**UX:** Progress bar of steps, Back/Continue, review with Edit links, success screen with reference.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Registrations, onboarding, applications

**Avoid when**
- Short forms (one page is faster)

**Apps Script services:** HtmlService, CacheService, MailApp

**Server functions**
- `api('registrations.submit', { data }) → { reference }`
- `submitRegistration_()`

**Client techniques**
- Steps rendered from functions
- FIELD_STEP map for server errors
- aria-current="step"

**Files:** `AppRoutes.gs`, `Schemas.gs (Registrations)`, `Register.html`

**Connect to data**
- Public form: deploy a web app (Execute as: Me, Access: Anyone).

**Make it production-ready**
- Honeypot + throttle
- Confirmation email with escaped values

**Limitations**
- Anonymous visitors have no identity

**Security**
- Public endpoint: validate every field; keep helpers private_

**Performance**
- One write on submit

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form), [public-form-spam](ui-mapping.md#public-form-spam)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md), [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) · [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

---

### <a id="conditional-fields"></a>Conditional fields & sections

Sections appear based on answers (minor → guardian; corporate → company).

**Problem:** Ask only what is relevant.

**UX:** Re-render the step when a controlling field changes; required-ness follows visibility.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Branching forms

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `Server re-checks the same conditions`

**Client techniques**
- State object + re-render

**Files:** `Register.html`

**Connect to data**
- Mirror conditions in server validation.

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Never trust hidden fields; validate conditions server-side

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)

**Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

---

### <a id="searchable-select"></a>Searchable select (combobox)

Type to filter a list, arrow keys to move, Enter to pick.

**Problem:** Native selects with 50+ options are slow to use.

**UX:** Listbox under the input; aria-activedescendant; free text allowed if configured.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Cities, customers, products

**Avoid when**
- < 7 options (radio/select)

**Apps Script services:** HtmlService

**Server functions**
- `api('records.list', { query: { search, pageSize: 6 } }) (remote options)`

**Client techniques**
- role=combobox/listbox/option
- Debounce

**Files:** `UiKit.html`

**Connect to data**
- Preload small lists; query the server for large ones.

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [search-autocomplete](ui-mapping.md#search-autocomplete)

**Recipes:** [17-search-autocomplete.md](../recipes/17-search-autocomplete.md)

**Docs:** [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

---

### <a id="date-time-inputs"></a>Date, time & range inputs

Native date/time/datetime-local inputs parsed in the project time zone.

**Problem:** Dates shift by a day when parsed as UTC.

**UX:** Native pickers; min/max; range pairs validated (from ≤ to).

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Bookings, due dates, reports

**Avoid when**
- —

**Apps Script services:** Utilities, Session

**Server functions**
- `Utilities.parseDate(text, Session.getScriptTimeZone(), pattern)`
- `parseDateInput_()`

**Client techniques**
- <input type="date">
- Send yyyy-MM-dd strings

**Files:** `Utils.gs`

**Connect to data**
- Set timeZone in appsscript.json.

**Make it production-ready**
- —

**Limitations**
- Date objects cannot cross google.script.run

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/reports/report-builder.html](../mockups/reports/report-builder.html)

**Mappings:** [time-zone-display](ui-mapping.md#time-zone-display)

**Recipes:** [08-dates-time-zones.md](../recipes/08-dates-time-zones.md)

**Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="file-upload-dropzone"></a>File upload dropzone

Drag-and-drop or click to upload to a Drive folder with progress, validation and retry.

**Problem:** Collect documents/photos from staff or clients.

**UX:** Dropzone, queue with progress, rejected files explained, uploaded list with links.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small documents and images

**Avoid when**
- Large media (tens of MB+)

**Apps Script services:** DriveApp, Utilities

**Server functions**
- `api('files.upload', { name, mimeType, base64 })`
- `DriveFiles.upload()`

**Client techniques**
- FileReader.readAsDataURL + onprogress
- Keyboard-accessible dropzone

**Files:** `DriveFiles.gs`, `Uploads.html`

**Connect to data**
- Set UPLOAD_FOLDER_ID in Script Properties.

**Make it production-ready**
- Allowlist types; sniff magic bytes; cap size

**Limitations**
- google.script.run max payload undocumented — test

**Security**
- Do not expose ScriptApp.getOAuthToken() to the page

**Performance**
- Base64 +33%

**Mockup:** [mockups/forms/file-upload-manager.html](../mockups/forms/file-upload-manager.html)

**Mappings:** [file-upload](ui-mapping.md#file-upload)

**Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)

**Docs:** [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [MDN: FileReader](https://developer.mozilla.org/en-US/docs/Web/API/FileReader)

---

### <a id="image-library"></a>Image library & picture links

Upload a photo (shrunk in the browser first) and get a link: private inside the app, or public with "anyone with the link"; show any picture by URL.

**Problem:** Pages need product photos, profile pictures and logos, but Apps Script cannot serve image files and photos are too big to send as they are.

**UX:** Pick → preview with new size → name and description → private or public link; picture cards with Copy link, Make public/private, Delete; tiles for missing pictures.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Product, profile and document pictures
- Logos and pictures that emails or Docs show (public link)

**Avoid when**
- Video or large media
- Pictures that must never be reachable by link (keep them private)

**Apps Script services:** DriveApp (one folder, File.setSharing), Utilities.base64Decode/base64Encode, Db (Images table)

**Server functions**
- `api('images.upload', { name, mimeType, base64, alt, share })`
- `api('images.get', { id }) → data: URI`
- `api('images.update', { id, share })`
- `UI.image(src|app-image:id)`
- `UI.prepareImage(file, { maxSide, maxBytes })`

**Client techniques**
- Canvas resize and re-encode before upload (UI.prepareImage)
- URL allowlist: https and data:image only; app-image:<id> resolved once per page

**Files:** `modules/Images.gs`, `Schemas.gs (Images)`, `UiKit.html`, `PageImages.html`

**Connect to data**
- Set IMAGES_FOLDER_ID to a Drive folder the app account can write.
- Show pictures with UI.image(record.photo) where photo holds an https URL or app-image:<id>.

**Make it production-ready**
- Private by default; turn on the public link per picture
- Check type by magic bytes; refuse SVG
- Describe every picture (alt text)

**Limitations**
- No image MIME type in ContentService: private pictures travel as data: URIs
- The public link form (drive.google.com/thumbnail) is a community pattern, unverified
- Admins can turn off link sharing

**Security**
- Anyone with a public link can see the picture
- Never put a picture URL into the page without UI.image (javascript: and SVG are refused)

**Performance**
- Shrink before upload; serve at most 2 MB per picture
- Base64 +33%

**Mockup:** [mockups/forms/image-library.html](../mockups/forms/image-library.html)

**Mappings:** [file-upload](ui-mapping.md#file-upload)

**Recipes:** [36-images-and-photo-urls.md](../recipes/36-images-and-photo-urls.md), [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)

**Docs:** [Drive File (getBlob, setSharing, getSharingAccess)](https://developers.google.com/apps-script/reference/drive/file) · [DriveApp.Access (ANYONE_WITH_LINK …)](https://developers.google.com/apps-script/reference/drive/access) · [ContentService.MimeType (no image types)](https://developers.google.com/apps-script/reference/content/mime-type) · [Drive API files resource (thumbnailLink, webContentLink)](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) · [MDN: HTMLCanvasElement.toBlob()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)

---

### <a id="repeatable-field-groups"></a>Repeatable field groups

Add/remove repeated sets of fields (family members, line items).

**Problem:** Variable-length data in one submission.

**UX:** “+ Add” button, remove per group, cap with explanation.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Line items, dependents

**Avoid when**
- —

**Apps Script services:** Validate.gs (json field)

**Server functions**
- `Store as a json field or child rows (e.g. OrderLines table)`

**Client techniques**
- Array in state, re-render

**Files:** `Register.html`

**Connect to data**
- Small lists: one json column. Large/queryable lists: a child table keyed by parent id.

**Make it production-ready**
- Cap the count server-side

**Limitations**
- A cell holds at most 50,000 characters

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)

**Docs:** [Files you can store in Google Drive (Sheets limits)](https://support.google.com/drive/answer/37603)

---

### <a id="review-confirmation"></a>Review & confirmation screen

Summary of answers with Edit links, consent checkbox, success screen with reference.

**Problem:** Prevents mistakes before an irreversible submit.

**UX:** Definition list; success state with next steps.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Wizards, payments, bookings

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `Db.nextNumber_() for references`

**Client techniques**
- role=status on success

**Files:** `Register.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

---

### <a id="draft-autosave"></a>Draft autosave & resume

Answers saved locally while typing; a banner offers to resume.

**Problem:** Long forms lose work on refresh or connection drops.

**UX:** “Draft saved” hint; Resume/Discard banner.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Long forms

**Avoid when**
- Shared computers with sensitive data (or clear on submit)

**Apps Script services:** PropertiesService.getUserProperties() (optional server drafts)

**Server functions**
- `Optional: api("drafts.save", { formId, data })`

**Client techniques**
- UI.storage (localStorage with try/catch)
- Debounced save

**Files:** `Register.html`

**Connect to data**
- Start with localStorage; add server drafts if users switch devices.

**Make it production-ready**
- Do not store sensitive data in drafts

**Limitations**
- localStorage can be unavailable in the sandbox

**Security**
- Drafts on shared devices are readable by the next user

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [user-preferences](ui-mapping.md#user-preferences)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)

**Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties)

---

### <a id="dynamic-form-builder"></a>Schema-driven form builder

Admins build forms from a palette; generates preview, a Db schema and FormApp code.

**Problem:** New forms without code changes.

**UX:** Palette, sortable canvas (DnD + buttons), properties panel, preview/schema/code tabs.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Many similar forms owned by admins

**Avoid when**
- One fixed form

**Apps Script services:** PropertiesService or a _Forms sheet, FormApp (optional)

**Server functions**
- `api('forms.saveDefinition', { title, fields })`
- `FormApp.create(title).addTextItem()…`

**Client techniques**
- HTML5 DnD + keyboard
- Code generated as text

**Files:** `Forms.gs`, `FormsAdmin.html`

**Connect to data**
- Store definitions as JSON; render them with the same component code.

**Make it production-ready**
- Version definitions
- Never eval definitions

**Limitations**
- FormApp branching is limited compared with the Forms UI

**Security**
- Treat definitions as data

**Performance**
- —

**Mockup:** [mockups/forms/dynamic-form-builder.html](../mockups/forms/dynamic-form-builder.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form), [google-form-processing](ui-mapping.md#google-form-processing)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [FormApp](https://developers.google.com/apps-script/reference/forms/form-app)

---

### <a id="google-forms-integration"></a>Google Forms + onFormSubmit

Native Google Form with a script that reacts to each submission.

**Problem:** Surveys and intake without building UI.

**UX:** Google’s form UI; your script sends emails, updates rows, creates tasks.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **no** · dialog: **no** · webapp: **no** · external: **no**

**Use when**
- Simple intake, surveys

**Avoid when**
- Custom logic during the form (live pricing, lookups)

**Apps Script services:** FormApp, ScriptApp, MailApp

**Server functions**
- `ScriptApp.newTrigger('onFormSubmitInstalled').forSpreadsheet(ss).onFormSubmit().create()`
- `e.namedValues`

**Client techniques**
- —

**Files:** `Triggers.gs`, `FormWorkflows.gs`

**Connect to data**
- Link the form to the spreadsheet; install the trigger from one service account.

**Make it production-ready**
- Validate e.namedValues; forms accept anything typed

**Limitations**
- Script-created responses do not fire triggers

**Security**
- Escape values in emails

**Performance**
- —

**No mockup:** No HTML mockup: the UI is the native Google Forms editor/viewer. See recipes/27-forms-workflows.md for the trigger code.

**Mappings:** [google-form-processing](ui-mapping.md#google-form-processing)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) · [Event objects](https://developers.google.com/apps-script/guides/triggers/events)

---

## Dashboards & analytics

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [KPI stat tiles](#kpi-cards) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-kpi.html) |
| [Trend indicators & period comparison](#trend-comparison) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-kpi.html) |
| [Line & area charts](#line-area-charts) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/charts/chart-gallery.html) |
| [Bar & column charts (grouped, stacked, horizontal)](#bar-column-charts) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/charts/chart-gallery.html) |
| [Donut chart](#donut-pie-charts) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/charts/chart-gallery.html) |
| [Scatter plot](#scatter-charts) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-analytics.html) |
| [Funnel / conversion chart](#funnel-chart) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/crm/crm-pipeline.html) |
| [Goal & progress meters](#goal-progress) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-kpi.html) |
| [Dashboard filter row](#date-range-filter-dashboard) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-analytics.html) |
| [Drill-down from charts](#drill-down-detail) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-analytics.html) |
| [Activity feed & timeline](#activity-feed) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-kpi.html) |
| [Dashboard refresh & export](#dashboard-export-refresh) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/dashboards/dashboard-analytics.html) |
| [Native Sheets charts (EmbeddedChart)](#native-sheets-charts) | native | sidebar: **no** · dialog: **no** · webapp: **no** · external: **no** | [open](../mockups/charts/chart-gallery.html) |
| [Looker Studio dashboards](#looker-studio-embed) | native | sidebar: **no** · dialog: **no** · webapp: **limited** · external: **yes** | limitation |

### <a id="kpi-cards"></a>KPI stat tiles

Headline numbers with delta vs a named period and a sparkline.

**Problem:** Owners want the state of the business in five seconds.

**UX:** One hero number, 3–4 supporting tiles, goal meter, “Updated” time.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Dashboards, sidebars (1–2 tiles)

**Avoid when**
- Many numbers (use a table)

**Apps Script services:** SpreadsheetApp, CacheService

**Server functions**
- `api('dashboard.kpis', { from, to })`
- `dashboardKpis_()`

**Client techniques**
- Charts.sparkline
- Intl.NumberFormat (₹, compact)

**Files:** `AppRoutes.gs`, `Dashboard.html`

**Connect to data**
- Aggregate with Db.all() on the server; return numbers only.

**Make it production-ready**
- Cache per range

**Limitations**
- —

**Security**
- —

**Performance**
- One call for all tiles

**Mockup:** [mockups/dashboards/dashboard-kpi.html](../mockups/dashboards/dashboard-kpi.html)

**Mappings:** [kpi-cards](ui-mapping.md#kpi-cards)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache)

---

### <a id="trend-comparison"></a>Trend indicators & period comparison

Up/down deltas colored by meaning plus the comparison period named in text.

**Problem:** A number alone does not say if things improved.

**UX:** ▲ 13.9% vs previous 30 days (icon + text, not color alone).

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Every KPI

**Avoid when**
- —

**Apps Script services:** SpreadsheetApp

**Server functions**
- `Return current and previous values from one route`

**Client techniques**
- .delta.up/.down/.flat

**Files:** `Dashboard.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-kpi.html](../mockups/dashboards/dashboard-kpi.html)

**Mappings:** [kpi-cards](ui-mapping.md#kpi-cards)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

### <a id="line-area-charts"></a>Line & area charts

Change over time with crosshair tooltip, legend, end label and table view.

**Problem:** Spot trends and seasonality.

**UX:** 2px lines, hairline grid, crosshair snaps to dates, keyboard arrows move the readout.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Time series, up to ~4 series

**Avoid when**
- Unordered categories

**Apps Script services:** HtmlService

**Server functions**
- `Return { x: [ISO dates], series: [{ name, values }] }`

**Client techniques**
- Charts.line(el, opts)
- Table view toggle

**Files:** `UiKit.html (charts.js)`

**Connect to data**
- Aggregate per day/week server-side.

**Make it production-ready**
- One y-axis per chart

**Limitations**
- No zoom/pan in charts.js

**Security**
- Labels inserted with textContent

**Performance**
- Dozens to hundreds of points

**Mockup:** [mockups/charts/chart-gallery.html](../mockups/charts/chart-gallery.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Google Charts](https://developers.google.com/chart)

---

### <a id="bar-column-charts"></a>Bar & column charts (grouped, stacked, horizontal)

Compare categories; stacked for composition; horizontal for rankings.

**Problem:** Which plan/city/channel performs best?

**UX:** ≤24px bars with rounded data-ends, 2px gaps, per-bar tooltip, value labels when they fit.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Category comparisons, rankings

**Avoid when**
- Long time series (line)

**Apps Script services:** HtmlService

**Server functions**
- `Return { categories, series }`

**Client techniques**
- Charts.bar(el, { stacked, horizontal, onSelect })

**Files:** `UiKit.html (charts.js)`

**Connect to data**
- —

**Make it production-ready**
- ≤ 8 series; fold the rest into Other

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/charts/chart-gallery.html](../mockups/charts/chart-gallery.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Google Charts](https://developers.google.com/chart)

---

### <a id="donut-pie-charts"></a>Donut chart

Share of a total for 2–5 parts with center total and percentage legend.

**Problem:** How is revenue split by payment method?

**UX:** Segments separated by surface gaps; tooltip and table view.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Few parts, clearly different sizes

**Avoid when**
- Many slices or close values

**Apps Script services:** HtmlService

**Server functions**
- `Return [{ label, value }]`

**Client techniques**
- Charts.donut

**Files:** `UiKit.html (charts.js)`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/charts/chart-gallery.html](../mockups/charts/chart-gallery.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Google Charts](https://developers.google.com/chart)

---

### <a id="scatter-charts"></a>Scatter plot

Relationship between two measures per item, up to 3 groups.

**Problem:** Do long-tenure customers spend more?

**UX:** 8px dots with surface ring, 24px hit targets, tooltip with both values.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Correlation, outliers

**Avoid when**
- Time series

**Apps Script services:** HtmlService

**Server functions**
- `Return { series: [{ name, points: [{ x, y, label }] }] }`

**Client techniques**
- Charts.scatter

**Files:** `UiKit.html (charts.js)`

**Connect to data**
- —

**Make it production-ready**
- Sample large populations

**Limitations**
- Max 3 colored groups

**Security**
- —

**Performance**
- A few hundred points

**Mockup:** [mockups/dashboards/dashboard-analytics.html](../mockups/dashboards/dashboard-analytics.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Google Charts](https://developers.google.com/chart)

---

### <a id="funnel-chart"></a>Funnel / conversion chart

Stages with counts and step conversion percentages.

**Problem:** Where do leads drop off?

**UX:** Horizontal bars per stage with “n · %” labels.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Ordered stages

**Avoid when**
- Unordered categories

**Apps Script services:** HtmlService

**Server functions**
- `Return [{ label, value }] in stage order`

**Client techniques**
- Charts.funnel

**Files:** `UiKit.html (charts.js)`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- No native funnel in Google Charts or Sheets

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/crm/crm-pipeline.html](../mockups/crm/crm-pipeline.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Google Charts](https://developers.google.com/chart)

---

### <a id="goal-progress"></a>Goal & progress meters

Progress bar toward a target with numbers in text.

**Problem:** Are we on track for the month?

**UX:** role=progressbar with aria-valuenow; color shifts near limits.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Targets, quotas, job progress

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `Return { done, target }`

**Client techniques**
- .progress

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-kpi.html](../mockups/dashboards/dashboard-kpi.html)

**Mappings:** [kpi-cards](ui-mapping.md#kpi-cards), [job-status](ui-mapping.md#job-status)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [HTML Service overview](https://developers.google.com/apps-script/guides/html)

---

### <a id="date-range-filter-dashboard"></a>Dashboard filter row

One row of filters (date presets, dimensions) that scopes every number and chart below it.

**Problem:** Numbers must agree across charts.

**UX:** Presets first; refetch keeps the frame (dimmed) instead of flashing.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Analytics pages

**Avoid when**
- —

**Apps Script services:** SpreadsheetApp, CacheService

**Server functions**
- `api('analytics.summary', { days, plan, channel })`

**Client techniques**
- Charts.setLoading(true)
- Stale-response guard

**Files:** `Analytics.gs`, `Analytics.html`

**Connect to data**
- Return all aggregates for the slice in one response.

**Make it production-ready**
- Cache per filter combination

**Limitations**
- —

**Security**
- —

**Performance**
- One call per filter change

**Mockup:** [mockups/dashboards/dashboard-analytics.html](../mockups/dashboards/dashboard-analytics.html)

**Mappings:** [kpi-cards](ui-mapping.md#kpi-cards), [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache)

---

### <a id="drill-down-detail"></a>Drill-down from charts

Click (or Enter on) a bar to see the underlying records in a drawer.

**Problem:** From “this week is high” to “which orders”.

**UX:** Focusable marks with role=button; drawer with a table.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Analytics with explainable totals

**Avoid when**
- —

**Apps Script services:** SpreadsheetApp

**Server functions**
- `api('analytics.drill', { weekStart, … })`

**Client techniques**
- Charts.bar({ onSelect })
- UI.drawer

**Files:** `Analytics.gs`

**Connect to data**
- —

**Make it production-ready**
- Paginate drill results

**Limitations**
- —

**Security**
- Apply the same access rules as the list views

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-analytics.html](../mockups/dashboards/dashboard-analytics.html)

**Mappings:** [charts](ui-mapping.md#charts), [server-filter-pagination](ui-mapping.md#server-filter-pagination)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

---

### <a id="activity-feed"></a>Activity feed & timeline

Recent events with avatars and relative times; timelines for record history.

**Problem:** What just happened?

**UX:** List with “5 minutes ago”; timeline dots colored by status.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Dashboards, record details

**Avoid when**
- —

**Apps Script services:** SpreadsheetApp

**Server functions**
- `Db.query(table, { sort: createdAt desc, pageSize: 10 })`

**Client techniques**
- UI.format.relative
- .timeline

**Files:** `Dashboard.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-kpi.html](../mockups/dashboards/dashboard-kpi.html)

**Mappings:** [audit-log](ui-mapping.md#audit-log)

**Recipes:** [19-errors-logging.md](../recipes/19-errors-logging.md)

**Docs:** [HTML Service overview](https://developers.google.com/apps-script/guides/html)

---

### <a id="dashboard-export-refresh"></a>Dashboard refresh & export

Manual refresh with busy state, “Updated hh:mm”, CSV of the aggregates.

**Problem:** Trust in the numbers and reuse elsewhere.

**UX:** Refresh button spinner; export downloads the table behind the chart.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- All dashboards

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `UI.download(filename, csv)`

**Client techniques**
- UI.busy

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- Prefer refresh over constant polling

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/dashboards/dashboard-analytics.html](../mockups/dashboards/dashboard-analytics.html)

**Mappings:** [csv-export](ui-mapping.md#csv-export), [live-refresh](ui-mapping.md#live-refresh)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions)

---

### <a id="native-sheets-charts"></a>Native Sheets charts (EmbeddedChart)

Charts created by script inside the spreadsheet that update with the data.

**Problem:** Users who stay in Sheets want charts there.

**UX:** Standard Sheets chart objects.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **no** · dialog: **no** · webapp: **no** · external: **no**

**Use when**
- Reports living in the spreadsheet

**Avoid when**
- App UIs (use HTML charts)

**Apps Script services:** SpreadsheetApp

**Server functions**
- `sheet.newChart().setChartType(Charts.ChartType.COLUMN).addRange(range).setPosition(r, c, 0, 0).build()`
- `sheet.insertChart(chart)`

**Client techniques**
- —

**Files:** `Reports.gs`

**Connect to data**
- Point the chart at a summary range your job maintains.

**Make it production-ready**
- —

**Limitations**
- Less styling control than HTML

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/charts/chart-gallery.html](../mockups/charts/chart-gallery.html)

**Mappings:** [charts](ui-mapping.md#charts)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [EmbeddedChartBuilder (native Sheets charts)](https://developers.google.com/apps-script/reference/spreadsheet/embedded-chart-builder)

---

### <a id="looker-studio-embed"></a>Looker Studio dashboards

Google’s BI tool connected to the sheet; embed or share the report.

**Problem:** Read-only dashboards without code.

**UX:** Drag-and-drop BI reports.

**Implementation:** Native Apps Script / Google Workspace feature · **Complexity:** basic · sidebar: **no** · dialog: **no** · webapp: **limited** · external: **yes**

**Use when**
- Self-serve analytics, scheduled PDF emails

**Avoid when**
- Interactive editing, custom workflows

**Apps Script services:** (Looker Studio, not Apps Script)

**Server functions**
- `—`

**Client techniques**
- —

**Files:** —

**Connect to data**
- Connect Looker Studio to the spreadsheet; share or embed.

**Make it production-ready**
- —

**Limitations**
- Separate product; data freshness depends on connector caching

**Security**
- Sharing permissions are managed in Looker Studio

**Performance**
- —

**No mockup:** Not an Apps Script UI: build the dashboard in Looker Studio and link to it from your app.

**Mappings:** [charts](ui-mapping.md#charts), [large-data](ui-mapping.md#large-data)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [Looker Studio](https://lookerstudio.google.com/)

---

## Business applications

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Mini CRM (contacts, deals, activities)](#mini-crm) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/crm/crm-pipeline.html) |
| [Sales pipeline board](#sales-pipeline) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/crm/crm-pipeline.html) |
| [Kanban board](#kanban-board) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/kanban/kanban-board.html) |
| [Task & project management](#task-project-management) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/kanban/kanban-board.html) |
| [Calendar & appointment booking](#appointment-scheduler) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/calendars/calendar-scheduler.html) |
| [Inventory & stock movements](#inventory-orders) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/inventory-management.html) |
| [Customer portal](#customer-portal) | custom | sidebar: **no** · dialog: **no** · webapp: **yes** · external: **limited** | [open](../mockups/portals/customer-portal.html) |
| [Payment & installment tracker](#payment-installment-tracker) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/payment-tracker.html) |
| [Invoice & receipt](#invoice-receipt) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/payment-tracker.html) |
| [Employee attendance](#employee-attendance) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/admin/user-management.html) |
| [Approval workflow](#approval-workflow) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/approval-workflow.html) |
| [Helpdesk & support ticketing](#helpdesk-ticketing) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/helpdesk-tickets.html) |
| [HR directory & leave portal](#hr-portal) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/hr-portal.html) |
| [AI Sheet Copilot & Assistant](#ai-copilot) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/ai-copilot.html) |
| [WhatsApp panel (self-hosted OpenWA gateway)](#whatsapp-panel) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/whatsapp-panel.html) |
| [Event registration & check-in](#event-checkin) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/event-checkin.html) |
| [Booking & registration](#booking-registration) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/forms/multi-step-form.html) |
| [Campaign & messaging manager](#campaign-messaging) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/automation/campaign-manager.html) |
| [Settings & admin control panel](#admin-control-panel) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/admin/settings-configuration.html) |
| [Report builder](#report-builder) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/reports/report-builder.html) |
| [Secret vault & password locker](#encrypted-vault) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/encrypted-vault.html) |
| [QR attendance & mobile check-in kiosk](#qr-attendance-kiosk) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/qr-attendance.html) |
| [Coaching academy & batch management portal](#coaching-academy-portal) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/coaching-management.html) |
| [Quote to cash & invoice aging](#invoice-quote-to-cash) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **no** | [open](../mockups/business/invoice-quote-to-cash.html) |
| [Appointment booking & slot scheduling](#appointment-booking) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/appointment-booking.html) |
| [Clinic patient & prescription manager](#clinic-patient-manager) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/clinic-patient-manager.html) |
| [Property site-visit & lead tracker](#property-lead-tracker) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/property-lead-tracker.html) |
| [Support SLA helpdesk & ticket portal](#helpdesk-sla-portal) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/business/helpdesk-sla-portal.html) |

### <a id="mini-crm"></a>Mini CRM (contacts, deals, activities)

Customers, deals by stage, activity log and a weighted forecast on Google Sheets.

**Problem:** Small teams outgrow a single contact sheet but not into Salesforce.

**UX:** Pipeline board/list, deal drawer with timeline, KPI strip.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Teams under ~10 sellers, thousands of deals

**Avoid when**
- Email sync, sequences, large teams

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list', { table: 'Deals' })`
- `api('deals.activities' | 'deals.logActivity')`

**Client techniques**
- Board/list toggle
- Charts.funnel

**Files:** `Schemas.gs (Customers, Deals, Activities)`, `AppRoutes.gs`, `Pipeline.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Owner-based ownRows if reps should only see theirs

**Limitations**
- No email sync

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- —

**Mockup:** [mockups/crm/crm-pipeline.html](../mockups/crm/crm-pipeline.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [save-record](ui-mapping.md#save-record), [charts](ui-mapping.md#charts)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app)

---

### <a id="sales-pipeline"></a>Sales pipeline board

Deals grouped by stage with totals and probabilities.

**Problem:** See the whole pipeline and its value at a glance.

**UX:** Stage columns with sum and count, value bars, deal cards.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Stage-based sales

**Avoid when**
- —

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.update', { table: 'Deals', patch: { stage } })`

**Client techniques**
- Optimistic stage change

**Files:** `Pipeline.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Probabilities in a settings table

**Limitations**
- —

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- —

**Mockup:** [mockups/crm/crm-pipeline.html](../mockups/crm/crm-pipeline.html)

**Mappings:** [drag-drop-reorder](ui-mapping.md#drag-drop-reorder), [kpi-cards](ui-mapping.md#kpi-cards)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app)

---

### <a id="kanban-board"></a>Kanban board

Status columns with drag-and-drop, keyboard moves, WIP limits and optimistic saves.

**Problem:** Visual task flow for small teams.

**UX:** Cards with priority, assignee, due date; rollback with announcement on failure.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Tasks, content calendars, hiring

**Avoid when**
- Real-time collaboration by many users

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('tasks.move', { id, status, position, expectedUpdatedAt })`

**Client techniques**
- HTML5 DnD
- Alt+Arrow keys
- Fractional positions
- aria-live

**Files:** `AppRoutes.gs`, `Schemas.gs (Tasks)`, `Board.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Renumber positions occasionally

**Limitations**
- No live sync; refresh on tab focus

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- One row write per move

**Mockup:** [mockups/kanban/kanban-board.html](../mockups/kanban/kanban-board.html)

**Mappings:** [drag-drop-reorder](ui-mapping.md#drag-drop-reorder), [optimistic-update](ui-mapping.md#optimistic-update)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API)

---

### <a id="task-project-management"></a>Task & project management

Tasks with assignees, due dates, labels and projects; board and list views.

**Problem:** Lightweight project tracking next to the team’s data.

**UX:** Filters by assignee, overdue highlighting, project progress bars.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small internal projects

**Avoid when**
- Complex dependencies (use a PM tool)

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list', { table: 'Tasks', query })`

**Client techniques**
- Board + list

**Files:** `Schemas.gs (Tasks)`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Daily digest email per assignee via a trigger

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/kanban/kanban-board.html](../mockups/kanban/kanban-board.html)

**Mappings:** [server-filter-pagination](ui-mapping.md#server-filter-pagination), [scheduled-automation](ui-mapping.md#scheduled-automation)

**Recipes:** [11-trigger-management.md](../recipes/11-trigger-management.md)

**Docs:** [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)

---

### <a id="appointment-scheduler"></a>Calendar & appointment booking

Month grid, day agenda, slot picker and double-booking-safe booking with Google Calendar invites.

**Problem:** Clients book sessions without back-and-forth.

**UX:** Keyboard-navigable grid, available/taken slots, conflict message, time zone stated.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Coaching, clinics, consultations

**Avoid when**
- High-volume public booking with payments first

**Apps Script services:** CalendarApp, LockService, Utilities

**Server functions**
- `api('appointments.range' | 'appointments.availability' | 'appointments.book')`

**Client techniques**
- Roving tabindex grid
- Slot toggle buttons

**Files:** `AppRoutes.gs`, `Schemas.gs (Appointments)`, `Calendar.html`

**Connect to data**
- Set BOOKING.CALENDAR_ID and hours in AppRoutes.gs; add the calendar scope.

**Make it production-ready**
- Re-check clashes inside the lock
- Event first, row second, delete event on failure

**Limitations**
- Calendar event creation quotas

**Security**
- Calendar titles are never sent to the client

**Performance**
- —

**Mockup:** [mockups/calendars/calendar-scheduler.html](../mockups/calendars/calendar-scheduler.html)

**Mappings:** [calendar-booking](ui-mapping.md#calendar-booking), [time-zone-display](ui-mapping.md#time-zone-display)

**Recipes:** [26-calendar-booking.md](../recipes/26-calendar-booking.md)

**Docs:** [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app)

---

### <a id="inventory-orders"></a>Inventory & stock movements

Products with stock bars, reorder alerts and an append-only movement log.

**Problem:** Know what to reorder; audit every change.

**UX:** Low/out filters, adjust dialog previewing new stock, history drawer.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small shops, studios, clinics

**Avoid when**
- High-frequency e-commerce

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('inventory.adjust', { productId, type, quantity, reason })`
- `Computed column formula via Db (stockValue)`

**Client techniques**
- Preview before save

**Files:** `Inventory.gs (modules: inventory.*)`, `Schemas.gs (Products, StockMovements)`, `Inventory.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Send deltas, compute stock on the server under the lock

**Limitations**
- LockService serializes writes

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- —

**Mockup:** [mockups/business/inventory-management.html](../mockups/business/inventory-management.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [audit-log](ui-mapping.md#audit-log)

**Recipes:** [09-locks-concurrency.md](../recipes/09-locks-concurrency.md)

**Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="customer-portal"></a>Customer portal

Customers see their sessions, invoices and profile; cancel within policy; pay via link.

**Problem:** Fewer “when is my session / what do I owe” messages.

**UX:** Mobile-first tabs: Overview, Sessions, Payments, Profile.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **yes** · external: **limited**

**Use when**
- Clients with Google accounts

**Avoid when**
- Clients without Google accounts (needs your own auth)

**Apps Script services:** Session, SpreadsheetApp, UrlFetchApp

**Server functions**
- `api('portal.overview' | 'portal.sessions' | 'portal.payments' | 'portal.saveProfile')`
- `api('appointments.cancel')`
- `api('payments.link')`

**Client techniques**
- ARIA tabs
- target=_blank for payment pages

**Files:** `Portal.gs (modules: portal.*, appointments.cancel)`, `Payments.gs (modules: payments.link)`, `WebApp.gs`, `Schemas.gs (ownRows)`, `Portal.html`

**Connect to data**
- Choose the identity model first (User accessing vs own sign-in).
- Add customers to _Users with role customer.

**Make it production-ready**
- Rate-limit actions
- Server-side prices only

**Limitations**
- Each customer authorizes the app once (User accessing)

**Security**
- Identity from Session, never from the client
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- —

**Mockup:** [mockups/portals/customer-portal.html](../mockups/portals/customer-portal.html)

**Mappings:** [row-level-security](ui-mapping.md#row-level-security), [user-identity-roles](ui-mapping.md#user-identity-roles), [payment-collection](ui-mapping.md#payment-collection)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

---

### <a id="payment-installment-tracker"></a>Payment & installment tracker

Installment ledger with overdue detection, payment recording, reminders and receipts.

**Problem:** Chasing payments by hand loses money.

**UX:** Status tabs, overdue rows marked, row actions, bulk reminders job.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Programs paid in installments, memberships

**Avoid when**
- Full accounting (use accounting software)

**Apps Script services:** SpreadsheetApp, UrlFetchApp, MailApp, ScriptApp

**Server functions**
- `api('payments.summary' | 'payments.record' | 'payments.remind')`
- `api('jobs.start', { type: 'sendOverdueReminders' })`
- `Daily trigger markOverduePayments: Due → Overdue`

**Client techniques**
- Job progress polling
- Print CSS receipt

**Files:** `Payments.gs (modules: payments.*, sendOverdueReminders, markOverduePayments)`, `Schemas.gs (Payments)`, `Jobs.gs`, `Messaging.gs`, `Razorpay.gs`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Mark Paid only from verified sources
- Idempotent reminders

**Limitations**
- Email/URL Fetch quotas

**Security**
- Enforce permissions on the server (Db.access_), not by hiding buttons.

**Performance**
- Reminders in job batches

**Mockup:** [mockups/business/payment-tracker.html](../mockups/business/payment-tracker.html)

**Mappings:** [payment-collection](ui-mapping.md#payment-collection), [send-whatsapp](ui-mapping.md#send-whatsapp), [long-running-task](ui-mapping.md#long-running-task)

**Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md), [10-checkpointed-batch-jobs.md](../recipes/10-checkpointed-batch-jobs.md)

**Docs:** [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

---

### <a id="invoice-receipt"></a>Invoice & receipt

Printable invoice/receipt preview; PDF generated from a Docs template.

**Problem:** Professional documents without manual formatting.

**UX:** Preview modal with Print; PAID stamp on receipts.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Billing

**Avoid when**
- Tax-compliant e-invoicing (use dedicated software)

**Apps Script services:** DocumentApp, DriveApp

**Server functions**
- `Reports.pdfFromDocTemplate(templateId, folderId, name, values)`

**Client techniques**
- @media print

**Files:** `Reports.gs`

**Connect to data**
- Create a Docs template with {{placeholders}}.

**Make it production-ready**
- Sequential numbers via Db.nextNumber_ inside the lock

**Limitations**
- Docs created per day quota

**Security**
- Values inserted literally (no HTML/regex)

**Performance**
- —

**Mockup:** [mockups/business/payment-tracker.html](../mockups/business/payment-tracker.html)

**Mappings:** [pdf-generation](ui-mapping.md#pdf-generation), [print-layout](ui-mapping.md#print-layout)

**Recipes:** [15-pdf-reports.md](../recipes/15-pdf-reports.md)

**Docs:** [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app)

---

### <a id="employee-attendance"></a>Employee attendance

Check-in/out with server timestamps and a daily status list.

**Problem:** Simple attendance without a separate HR system.

**UX:** Big “Check in” button; today’s list with On time / Late / Not checked in.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small teams on Google Workspace

**Avoid when**
- Payroll-grade time tracking

**Apps Script services:** Session, SpreadsheetApp

**Server functions**
- `api('attendance.checkIn' | 'attendance.today')`

**Client techniques**
- —

**Files:** `People.gs (modules: attendance.*)`, `Schemas.gs (Attendance)`

**Connect to data**
- Identity from Session; time from new Date() on the server.

**Make it production-ready**
- One check-in per user per day (unique key email+date)

**Limitations**
- Location verification is not available reliably in the sandbox

**Security**
- Never accept client timestamps

**Performance**
- —

**Mockup:** [mockups/admin/user-management.html](../mockups/admin/user-management.html)

**Mappings:** [user-identity-roles](ui-mapping.md#user-identity-roles)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="approval-workflow"></a>Approval workflow

Submit → approve/reject with notes, no self-approval, email notifications, timeline.

**Problem:** Purchases, leave and refunds need accountable decisions.

**UX:** Inbox tabs, detail drawer with timeline, decision buttons.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Single-level approvals

**Avoid when**
- Complex multi-level routing (workflow engine)

**Apps Script services:** LockService, MailApp, Session

**Server functions**
- `api('requests.submit' | 'requests.decide' | 'requests.list')`
- `decideRequest_()`

**Client techniques**
- Note required when rejecting

**Files:** `AppRoutes.gs`, `Schemas.gs (Requests)`, `Approvals.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- Escalation trigger for stale requests
- Amount thresholds per role

**Limitations**
- —

**Security**
- readOnly status fields
- Server identity

**Performance**
- —

**Mockup:** [mockups/business/approval-workflow.html](../mockups/business/approval-workflow.html)

**Mappings:** [approval-workflow](ui-mapping.md#approval-workflow), [user-identity-roles](ui-mapping.md#user-identity-roles)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app)

---

### <a id="helpdesk-ticketing"></a>Helpdesk & support ticketing

Ticket queues with SLA countdowns, customer thread replies, internal notes, and staff assignment.

**Problem:** Customer support inquiries get lost in raw inboxes without accountable SLAs.

**UX:** Inbox split view, status/priority badges, SLA countdown pills, thread messages with internal notes.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Customer support
- Internal IT helpdesk

**Avoid when**
- Enterprise call center with multi-tier telephony

**Apps Script services:** SpreadsheetApp, Session, LockService

**Server functions**
- `api('helpdesk.createTicket' | 'helpdesk.reply' | 'helpdesk.assign' | 'helpdesk.close' | 'helpdesk.slaAudit')`

**Client techniques**
- Split list/detail layout
- Internal note checkbox

**Files:** `Helpdesk.gs`, `Schemas.gs (Tickets, TicketComments)`

**Connect to data**
- Pair with GmailSync for automated inbound email ingestion.

**Make it production-ready**
- Hourly SLA audit job with breach notifications
- Lock-protected comment thread writes

**Limitations**
- —

**Security**
- Field validation on customer input
- Admin-only SLA audit

**Performance**
- Paginated ticket lists

**Mockup:** [mockups/business/helpdesk-tickets.html](../mockups/business/helpdesk-tickets.html)

**Mappings:** [searchable-table](ui-mapping.md#searchable-table), [approval-workflow](ui-mapping.md#approval-workflow)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="hr-portal"></a>HR directory & leave portal

Employee directory with annual leave quota tracking, request submission, and manager approval workflows.

**Problem:** Leave balances and employee records scattered across spreadsheets without quota enforcement.

**UX:** Directory roster, leave quota progress bars, approval/rejection modals with note prompts.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small-to-medium team HR
- Employee leave management

**Avoid when**
- Complex payroll-grade tax deductions

**Apps Script services:** SpreadsheetApp, Session, LockService

**Server functions**
- `api('hr.requestLeave' | 'hr.decideLeave' | 'hr.onboardEmployee' | 'hr.getQuota')`

**Client techniques**
- Leave quota fill bars
- Approval decision modals

**Files:** `HR.gs`, `Schemas.gs (Employees, LeaveRequests)`

**Connect to data**
- Sync approved leaves to team Google Calendar with CalendarSync.

**Make it production-ready**
- Deduct days under lock upon approval
- Annual quota reset background job

**Limitations**
- —

**Security**
- Server identity validation
- No self-approval of leave

**Performance**
- —

**Mockup:** [mockups/business/hr-portal.html](../mockups/business/hr-portal.html)

**Mappings:** [approval-workflow](ui-mapping.md#approval-workflow), [user-identity-roles](ui-mapping.md#user-identity-roles)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="ai-copilot"></a>AI Sheet Copilot & Assistant

Conversational assistant with natural language sheet querying, schema tool calling, and action confirmation.

**Problem:** Users struggle with manual table filters and complex multi-step spreadsheet workflows.

**UX:** Chat stream with suggestion chips, markdown replies, and interactive tool execution cards.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Natural language data queries
- Automated task execution with human confirmation

**Avoid when**
- Offline environments without AI API keys

**Apps Script services:** Session, UrlFetchApp

**Server functions**
- `api('ai.chat' | 'ai.query' | 'ai.executeTool')`
- `AiTools.queryByNaturalLanguage()`
- `AiTools.dispatch()`

**Client techniques**
- Markdown stream
- Action confirmation buttons

**Files:** `AiTools.gs`, `AiClient.gs`, `AppRoutes.gs`

**Connect to data**
- Configure GEMINI_API_KEY or ANTHROPIC_API_KEY in Script Properties.

**Make it production-ready**
- Enforce caller role access before tool dispatch
- Human-in-the-loop confirmation before destructive actions

**Limitations**
- —

**Security**
- Safe dispatcher allowlist
- Redacted secret keys in chat

**Performance**
- Fast-path local caching

**Mockup:** [mockups/business/ai-copilot.html](../mockups/business/ai-copilot.html)

**Mappings:** [ai-text](ui-mapping.md#ai-text), [ai-agent-access](ui-mapping.md#ai-agent-access)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="whatsapp-panel"></a>WhatsApp panel (self-hosted OpenWA gateway)

Read and answer WhatsApp chats in the app: an OpenWA server you host keeps the session online; Apps Script stores the messages in a sheet, sends replies and enforces safe-sending rules.

**Problem:** Apps Script cannot hold a WhatsApp Web session (no browser, no lasting connections, 6-minute runs), and the official Cloud API needs approved templates for messages you start.

**UX:** Connection card, chat list with unread counts, message bubbles, a composer that confirms before a first message to a new chat.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Small teams replying to customers who wrote first
- Internal tools and prototypes

**Avoid when**
- Regulated or large-scale messaging (health, finance, EU/EEA end users): use the WhatsApp Cloud API
- Bulk or cold messaging

**Apps Script services:** UrlFetchApp, SpreadsheetApp, LockService, CacheService, ScriptApp

**Server functions**
- `api('wa.status' | 'wa.chats' | 'wa.messages' | 'wa.seen' | 'wa.send' | 'wa.check' | 'wa.refresh')`
- `OpenWA.sendText(to, text, { idempotencyKey })`
- `OpenWA.poll()`
- `openwaPoll() (trigger, every 5 minutes)`

**Client techniques**
- Chat list / thread split view
- Sent, delivered, read or not delivered on each reply; messages typed on the phone
- One send key per message, so a retry is never sent twice
- Confirmation dialog for new chats

**Files:** `OpenWA.gs`, `WaPanel.gs`, `Schemas.gs (WaMessages)`

**Connect to data**
- Script Properties OPENWA_BASE_URL, OPENWA_API_KEY and OPENWA_SESSION_ID, then install the triggers.

**Make it production-ready**
- A dedicated number and an operator key scoped to its session
- Incoming messages polled in arrival order and de-duplicated by WhatsApp message id
- Delivery statuses followed for 48 hours, only forward
- An Idempotency-Key on every send; caps on new chats a day and sends a minute

**Limitations**
- Unofficial gateway: the number can be restricted or banned
- Photos and files are not downloaded
- New messages arrive within about 5 minutes

**Security**
- https only; the key lives in Script Properties
- Every route needs the editor role
- Messages are personal data in an internal sheet, pruned after 90 days

**Performance**
- 100 messages per list page; a 3-minute budget per poll

**Mockup:** [mockups/business/whatsapp-panel.html](../mockups/business/whatsapp-panel.html)

**Mappings:** [send-whatsapp](ui-mapping.md#send-whatsapp)

**Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md)

**Docs:** [OpenWA: unofficial self-hosted WhatsApp API gateway (GitHub, MIT)](https://github.com/rmyndharis/OpenWA) · [OpenWA API specification (sessions, messages, webhooks)](https://github.com/rmyndharis/OpenWA/blob/main/docs/06-api-specification.md) · [OpenWA risk management (account bans, R002)](https://github.com/rmyndharis/OpenWA/blob/main/docs/16-risk-management.md) · [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) · [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app)

---

### <a id="event-checkin"></a>Event registration & check-in

Live attendee check-in console, unique ticket code validation and venue capacity tracking.

**Problem:** Long registration queues and duplicate event check-ins without live synchronization.

**UX:** Rapid ticket code scan input, live capacity utilization gauge, attendee roster with verified status.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Conferences, workshops, meetups

**Avoid when**
- Reserved seating stadium ticketing

**Apps Script services:** SpreadsheetApp, HtmlService, LockService

**Server functions**
- `api('events.create' | 'events.register' | 'events.checkIn' | 'events.stats')`

**Client techniques**
- Rapid barcode/ticket scan input
- Real-time capacity gauge

**Files:** `Events.gs`, `Schemas.gs (Events, EventAttendees)`, `PdfEngine.gs`

**Connect to data**
- Issue PDF ticket passes with PdfEngine.ticketPdf (ticket code as text; not wired to the page, no QR code).

**Make it production-ready**
- Enforce venue capacity under lock during registration
- One-time check-in validation

**Limitations**
- —

**Security**
- Ticket code uniqueness enforcement
- Honeypot protection on public registration

**Performance**
- —

**Mockup:** [mockups/business/event-checkin.html](../mockups/business/event-checkin.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form), [pdf-generation](ui-mapping.md#pdf-generation)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="booking-registration"></a>Booking & registration

Public sign-up or event registration with confirmation email and reference number.

**Problem:** Collect structured registrations without spam.

**UX:** Wizard or single form; success screen; email confirmation.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Programs, workshops, events

**Avoid when**
- Ticketing with seat maps/payments-first

**Apps Script services:** HtmlService, MailApp, CacheService

**Server functions**
- `api('registrations.submit', { data })`

**Client techniques**
- Honeypot field

**Files:** `AppRoutes.gs (submitRegistration_)`

**Connect to data**
- Deploy as a public web app.

**Make it production-ready**
- Throttle and validate

**Limitations**
- No CAPTCHA built in

**Security**
- Public endpoint hardening

**Performance**
- —

**Mockup:** [mockups/forms/multi-step-form.html](../mockups/forms/multi-step-form.html)

**Mappings:** [public-form-spam](ui-mapping.md#public-form-spam), [submit-form](ui-mapping.md#submit-form)

**Recipes:** [27-forms-workflows.md](../recipes/27-forms-workflows.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

---

### <a id="campaign-messaging"></a>Campaign & messaging manager

Audience filters, WhatsApp template variable mapping, preview, quota-aware launch and delivery stats.

**Problem:** Reminders and announcements to hundreds of clients without spam or double sends.

**UX:** Live audience count (opt-outs excluded), phone preview, schedule/throttle, progress with accepted/delivered/read/failed.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Opted-in client messaging

**Avoid when**
- Tens of thousands of recipients (dedicated platform)

**Apps Script services:** UrlFetchApp, MailApp, ScriptApp, SpreadsheetApp

**Server functions**
- `api('campaigns.audienceCount' | 'campaigns.launch' | 'campaigns.stats')`
- `WhatsApp.sendTemplate()`
- `Jobs (sendCampaign handler)`

**Client techniques**
- Debounced count
- textContent preview

**Files:** `Campaigns.gs`, `WhatsApp.gs`, `Messaging.gs`, `Jobs.gs`

**Connect to data**
- Approve templates in WhatsApp Manager first.
- Store consent per contact.

**Make it production-ready**
- Consent and opt-out handling
- Idempotent sends per (campaign, contact)

**Limitations**
- Accepted ≠ delivered
- Quotas

**Security**
- Never send to non-consenting contacts

**Performance**
- Throttled batches in a job

**Mockup:** [mockups/automation/campaign-manager.html](../mockups/automation/campaign-manager.html)

**Mappings:** [send-whatsapp](ui-mapping.md#send-whatsapp), [send-email](ui-mapping.md#send-email), [long-running-task](ui-mapping.md#long-running-task), [job-status](ui-mapping.md#job-status)

**Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md), [10-checkpointed-batch-jobs.md](../recipes/10-checkpointed-batch-jobs.md)

**Docs:** [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app)

---

### <a id="admin-control-panel"></a>Settings & admin control panel

Validated settings with unsaved-changes guard and write-only secret fields.

**Problem:** Change behaviour without editing code; rotate keys safely.

**UX:** Section nav, sticky save bar, Replace/Test for secrets, danger zone.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Any app with integrations

**Avoid when**
- —

**Apps Script services:** PropertiesService

**Server functions**
- `api('settings.get' | 'settings.save' | 'settings.setSecret' | 'settings.testIntegration')`

**Client techniques**
- beforeunload guard
- Dirty tracking

**Files:** `Settings.gs`, `Config.gs`

**Connect to data**
- Allowlist keys server-side.

**Make it production-ready**
- Never return secrets

**Limitations**
- Script Properties are visible to script editors

**Security**
- Admin-only routes
- Redacted logs

**Performance**
- —

**Mockup:** [mockups/admin/settings-configuration.html](../mockups/admin/settings-configuration.html)

**Mappings:** [app-settings](ui-mapping.md#app-settings)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties)

---

### <a id="report-builder"></a>Report builder

Pick dataset, filters, group-by, metric and chart; export, print or schedule by email.

**Problem:** Ad-hoc reporting without spreadsheet gymnastics.

**UX:** Config panel + preview (chart + table); schedule dialog.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Recurring management reports

**Avoid when**
- Complex BI (Looker Studio/BigQuery)

**Apps Script services:** SpreadsheetApp, MailApp, ScriptApp

**Server functions**
- `api('reports.run' | 'reports.schedule')`
- `Hourly trigger runScheduledReports reading _ReportSchedules`

**Client techniques**
- Charts.*
- UI.download

**Files:** `Analytics.gs (modules: reports.*, DATASETS allowlist)`, `Schemas.gs (ReportSchedules)`

**Connect to data**
- Allowlist datasets/fields/metrics on the server.

**Make it production-ready**
- One dispatcher trigger, not one per schedule

**Limitations**
- 20 triggers per user per script

**Security**
- Never build formulas from raw client strings

**Performance**
- Aggregate server-side

**Mockup:** [mockups/reports/report-builder.html](../mockups/reports/report-builder.html)

**Mappings:** [charts](ui-mapping.md#charts), [scheduled-automation](ui-mapping.md#scheduled-automation), [csv-export](ui-mapping.md#csv-export)

**Recipes:** [23-charts-dashboards.md](../recipes/23-charts-dashboards.md), [11-trigger-management.md](../recipes/11-trigger-management.md)

**Docs:** [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)

---

### <a id="encrypted-vault"></a>Secret vault & password locker

Zero-trust AES-256 encrypted secret storage in Google Sheets with 15s auto-hide and 30s clipboard auto-clear.

**Problem:** Storing shared passwords and API keys in plain spreadsheet cells exposes credentials to viewers and version history.

**UX:** Category & department filters, masked credentials, 15-second ephemeral reveal countdown, and password strength meter.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Shared team credentials, database passwords, SaaS API keys, SSH credentials

**Avoid when**
- Public passwords without encryption

**Apps Script services:** Utilities, LockService, SpreadsheetApp

**Server functions**
- `api('vault.list')`
- `api('vault.reveal', { id })`
- `api('vault.save', { title, secret })`
- `api('vault.delete', { id })`

**Client techniques**
- 15s countdown timer
- 30s clipboard wiping
- Password generator

**Files:** `CryptoService.gs`, `CredentialService.gs`, `AuditService.gs`, `Schemas.gs`

**Connect to data**
- Set VAULT_MASTER_KEY in Script Properties.

**Make it production-ready**
- Encrypt-then-MAC authentication tag
- Redact secrets from audit logs

**Limitations**
- Requires master key in Script Properties

**Security**
- In-memory decryption only
- Department boundaries

**Performance**
- PBKDF2 10,000 iterations (~25ms)

**Mockup:** [mockups/business/encrypted-vault.html](../mockups/business/encrypted-vault.html)

**Mappings:** [app-settings](ui-mapping.md#app-settings), [row-level-security](ui-mapping.md#row-level-security)

**Recipes:** [42-encrypted-in-sheet-secret-vault.md](../recipes/42-encrypted-in-sheet-secret-vault.md)

**Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [Properties Service](https://developers.google.com/apps-script/guides/properties)

---

### <a id="qr-attendance-kiosk"></a>QR attendance & mobile check-in kiosk

Mobile camera QR scanner, HMAC-signed personal badges, instant punch-in confirmation and offline sync buffer.

**Problem:** Manual roll calls and biometric fingerprint hardware are slow, expensive, and fail in field/mobile locations.

**UX:** Camera viewfinder overlay, live scan feedback, student/employee badge generator with countdown expiry, and attendance punch ledger.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Campus lectures, coaching institutes, field events, employee site check-in

**Avoid when**
- Fingerprint biometric hardware requirements

**Apps Script services:** SpreadsheetApp, LockService, Utilities, Session

**Server functions**
- `api('attendance.scanPunch')`
- `api('attendance.getBadge')`
- `api('attendance.todayLog')`
- `api('attendance.syncOffline')`

**Client techniques**
- HTML5 BarcodeDetector / video stream scanner
- 15s badge countdown
- Audio chime indicator
- localStorage offline buffer

**Files:** `QrAttendance.gs`, `BarcodeEngine.gs`, `Schemas.gs (Attendance, Attendees, _ScanLogs)`

**Connect to data**
- Deploy as a mobile-responsive Web App or run inside Google Sheets modal.

**Make it production-ready**
- HMAC-SHA256 signature verification with timestamp anti-replay
- LockService concurrency protection on punch logging

**Limitations**
- Requires camera permission in browser

**Security**
- Tamper-evident badge signatures
- Haversine GPS geofencing

**Performance**
- Local queue flushes in batches of 25 under single lock

**Mockup:** [mockups/business/qr-attendance.html](../mockups/business/qr-attendance.html)

**Mappings:** [submit-form](ui-mapping.md#submit-form), [offline-mode](ui-mapping.md#offline-mode)

**Recipes:** [43-mobile-qr-attendance-check-in.md](../recipes/43-mobile-qr-attendance-check-in.md)

**Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="coaching-academy-portal"></a>Coaching academy & batch management portal

Admissions pipeline, batch scheduling, penny-exact fee instalment plans, and session-by-session student attendance tracking.

**Problem:** Coaching institutes lose revenue from untracked fee instalments, messy student batches, and manual enquiry registers.

**UX:** Enquiry pipeline board, batch roster cards with seat occupancy gauges, instalment due table with 1-click reminders, and per-class attendance roll.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Coaching centers, training academies, private tutoring, skill bootcamps, dance/fitness classes

**Avoid when**
- Higher-ed multi-semester university degree programs

**Apps Script services:** SpreadsheetApp, LockService, Utilities, MailApp

**Server functions**
- `api('coaching.batches')`
- `api('coaching.admissions')`
- `api('coaching.calculateFees')`
- `api('coaching.saveAttendance')`
- `api('coaching.sendReminder')`

**Client techniques**
- Instalment calculator
- Batch capacity meters
- One-click WhatsApp reminder formatting
- Roll call toggle grid

**Files:** `CoachingService.gs`, `Batches.gs`, `Admissions.gs`, `Schemas.gs (Batches, Admissions, Students, FeePlans, Attendance)`

**Connect to data**
- Deploy as a standalone Web App or access via Google Sheets modal dialog.

**Make it production-ready**
- Calculate instalment due dates and split payments without penny rounding errors
- Atomic student batch enrollment under LockService

**Limitations**
- Batch attendance records capped at 50,000 rows per spreadsheet

**Security**
- Strict student row-level isolation
- Prevent duplicate student admission

**Performance**
- Batch attendance reads cached per class date

**Mockup:** [mockups/business/coaching-management.html](../mockups/business/coaching-management.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [submit-form](ui-mapping.md#submit-form)

**Recipes:** [44-coaching-admissions-batch-management.md](../recipes/44-coaching-admissions-batch-management.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)

---

### <a id="invoice-quote-to-cash"></a>Quote to cash & invoice aging

Approve quotes, issue invoice snapshots, record partial payments and review outstanding balances by age.

**Problem:** Manual quote conversion and disconnected receipts cause duplicate invoices and incorrect outstanding balances.

**UX:** Quote composer, approval queue, invoice list, payment form and aging table.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **no**

**Use when**
- A small domestic INR ledger with manually reviewed GST treatment

**Avoid when**
- Automated tax classification, statutory filing or e-invoice registration
- Exports, TDS, reverse charge or multi-currency accounting

**Apps Script services:** SpreadsheetApp, PropertiesService, LockService, HtmlService

**Server functions**
- `api('qtc.list')`
- `api('qtc.preview')`
- `api('qtc.create')`
- `api('qtc.approve')`
- `api('qtc.issue')`
- `api('qtc.receipt')`
- `api('qtc.company')`
- `api('qtc.pdf')`

**Client techniques**
- gasRun
- UI.h
- UI.busy
- Request tokens retained for retries

**Files:** `Code.gs`, `Math.gs`, `Index.html`, `UiKit.html`, `usersetup.html`

**Connect to data**
- Install the Day 6 bound-sheet template and run owner-only setup.

**Make it production-ready**
- Day 6 template implements the same action contracts
- Immutable invoice snapshots and locked number allocation
- PDF download; no external sharing or messages

**Limitations**
- Not a tax compliance guarantee
- Starter caps: 20 items per quote, 5,000 rows per ledger
- Shared-drive ownerless files are not supported
- Static mock PDF action shows a notice

**Security**
- Active-user identity with owner/editor/viewer roles
- Copy binding checked before pinned IDs are read
- Untrusted PDF strings escaped

**Performance**
- Bounded ledger scans; PDF conversion outside locks

**Mockup:** [mockups/business/invoice-quote-to-cash.html](../mockups/business/invoice-quote-to-cash.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [submit-form](ui-mapping.md#submit-form), [pdf-generation](ui-mapping.md#pdf-generation)

**Recipes:** [45-gst-invoicing-quote-to-cash.md](../recipes/45-gst-invoicing-quote-to-cash.md)

**Docs:** [Spreadsheet owner (null for shared drives)](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet#getOwner()) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [HtmlOutput (title, favicon, meta tags)](https://developers.google.com/apps-script/reference/html/html-output) · [CBIC GST Rule 46: tax invoice particulars](https://taxinformation.cbic.gov.in/content-page/explore-rules/1000136/1000001) · [CBIC IGST Act: nature and place of supply](https://cbic-gst.gov.in/hindi/IGST-bill-e.html)

---

### <a id="appointment-booking"></a>Appointment booking & slot scheduling

Multi-step booking wizard, automated slot availability, turnaround buffer protection, CalendarApp sync, and LockService double-booking guards.

**Problem:** Manual appointment scheduling causes race-condition double bookings, calendar clashes, and back-to-back consultant burnout without turnaround buffers.

**UX:** 5-step wizard (Service → Specialist → Date & Slot → Client Info → Confirmation), interactive slot chip matrix, and schedule ledger with cancellation modal.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Consulting agencies, legal/medical clinics, private tutors, wellness studios, scheduling portals

**Avoid when**
- Unscheduled walk-in customer queues

**Apps Script services:** SpreadsheetApp, CalendarApp, LockService, Utilities, MailApp

**Server functions**
- `api('booking.services')`
- `api('booking.staff')`
- `api('booking.slots')`
- `api('booking.create')`
- `api('booking.cancel')`
- `api('booking.adminList')`

**Client techniques**
- Roving slot chip selector
- Step progress wizard
- Real-time validation
- Instant confirmation banner

**Files:** `Code.gs`, `BookingService.gs`, `Index.html`, `usersetup.html`

**Connect to data**
- Install Day 7 template, run 1-Click Master Auto-Setup, and deploy as Web App.

**Make it production-ready**
- Wrap slot booking in LockService(10000) to eliminate race conditions
- In-lock slot re-verification immediately before write
- 2-way Google Calendar event synchronization

**Limitations**
- CalendarApp event creation daily quotas (250-1000/day)

**Security**
- Unique 24-character hex cancellation tokens
- Strict email and phone validation

**Performance**
- Slot calculation runs in <50ms; lock held for <200ms

**Mockup:** [mockups/business/appointment-booking.html](../mockups/business/appointment-booking.html)

**Mappings:** [calendar-booking](ui-mapping.md#calendar-booking), [submit-form](ui-mapping.md#submit-form), [time-zone-display](ui-mapping.md#time-zone-display)

**Recipes:** [46-appointment-booking-slot-scheduling.md](../recipes/46-appointment-booking-slot-scheduling.md)

**Docs:** [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="clinic-patient-manager"></a>Clinic patient & prescription manager

Patient registry, longitudinal consultation notes, vital signs assessment (BMI, blood pressure classification), and structured digital prescriptions.

**Problem:** Paper clinical files lead to lost medical histories, untracked vital sign progressions, and adverse drug reactions from missed allergy checks.

**UX:** Patient directory with phone search, interactive vital signs bar with auto-BMI, multi-line Rx table, and drug formulary stock ledger.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Outpatient medical clinics, general practitioners, pediatricians, dental practices, specialist consultants

**Avoid when**
- Inpatient hospital ICU bed management with telemetry

**Apps Script services:** SpreadsheetApp, LockService, Utilities, Session

**Server functions**
- `api('clinic.patients')`
- `api('clinic.savePatient')`
- `api('clinic.medicines')`
- `api('clinic.saveVisitAndRx')`
- `api('clinic.patientHistory')`
- `api('clinic.kpis')`

**Client techniques**
- Vital signs BMI/BP calculator
- Contraindication allergy warnings
- Rx pill count calculator
- Printable consultation sheet

**Files:** `Code.gs`, `ClinicService.gs`, `Index.html`, `usersetup.html`

**Connect to data**
- Install Day 8 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.

**Make it production-ready**
- Atomic visit and prescription persistence under LockService(10000)
- Red contraindication alerts on known drug allergies
- Immutable prescription snapshots

**Limitations**
- Google Sheets 10M cell limit supports 100,000+ patient records

**Security**
- Medical data confidentiality with strict role-based access
- Sanitized patient cell inputs

**Performance**
- Patient search indexed by phone and MRN in <30ms

**Mockup:** [mockups/business/clinic-patient-manager.html](../mockups/business/clinic-patient-manager.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [submit-form](ui-mapping.md#submit-form), [searchable-table](ui-mapping.md#searchable-table)

**Recipes:** [47-clinic-patient-prescription-manager.md](../recipes/47-clinic-patient-prescription-manager.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="property-lead-tracker"></a>Property site-visit & lead tracker

Real estate buyer pipeline, site visit scheduling, unit inventory availability, and concurrency-locked token reservations.

**Problem:** Uncoordinated buyer site visits and lost lead histories cause missed sales and race-condition double-tokening of property units.

**UX:** Buyer pipeline board, site visit tour booking wizard, tower/unit inventory cards, and earnest token deposit manager.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Real estate agencies, property builders, independent brokers, commercial leasing consultants

**Avoid when**
- Short-term hotel room hourly booking systems

**Apps Script services:** SpreadsheetApp, LockService, Utilities, Session

**Server functions**
- `api('property.properties')`
- `api('property.leads')`
- `api('property.saveLead')`
- `api('property.scheduleVisit')`
- `api('property.recordToken')`
- `api('property.kpis')`

**Client techniques**
- Buyer pipeline filter chips
- Unit availability cards
- Broker commission calculator
- Site visit scheduling calendar

**Files:** `Code.gs`, `PropertyService.gs`, `Index.html`, `usersetup.html`

**Connect to data**
- Install Day 9 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.

**Make it production-ready**
- Lock unit reservation under LockService(10000) to prevent double tokening
- In-lock status check immediately before updating to Tokened
- Integer subunit rupee calculations for earnest money

**Limitations**
- Google Sheets 10M cell limit supports 50,000+ visit records

**Security**
- Strict data validation on buyer phone and budget
- Sanitized property details

**Performance**
- Pipeline filtering runs in <25ms; unit locking in <100ms

**Mockup:** [mockups/business/property-lead-tracker.html](../mockups/business/property-lead-tracker.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [submit-form](ui-mapping.md#submit-form), [searchable-table](ui-mapping.md#searchable-table)

**Recipes:** [48-property-lead-site-visit-tracker.md](../recipes/48-property-lead-site-visit-tracker.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="helpdesk-sla-portal"></a>Support SLA helpdesk & ticket portal

Customer support queue with business-hours SLA deadline calculations, agent assignments, public replies, and private internal notes under LockService concurrency.

**Problem:** Support teams miss client SLAs because clock calculations fail to account for business hours and weekends, while lost context and ticket collision cause double-replies.

**UX:** Support queue with status & priority filters, dynamic SLA countdown badge (green on track, red breached), customer thread with private internal notes, and 1-click resolve with CSAT.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Customer support teams, internal IT helpdesks, SaaS support queues, agency client ticketing

**Avoid when**
- Real-time streaming chat rooms or phone call centers

**Apps Script services:** SpreadsheetApp, LockService, Utilities, Session

**Server functions**
- `api('helpdesk.list')`
- `api('helpdesk.get')`
- `api('helpdesk.create')`
- `api('helpdesk.reply')`
- `api('helpdesk.assign')`
- `api('helpdesk.resolve')`
- `api('helpdesk.agents')`
- `api('helpdesk.categories')`

**Client techniques**
- Queue status filter
- Dynamic SLA countdown timers
- Internal team note toggle
- 1-click agent assignment

**Files:** `Code.gs`, `HelpdeskService.gs`, `Index.html`, `usersetup.html`

**Connect to data**
- Install Day 10 template, run 1-Click Master Auto-Setup, and deploy as Web App or Sheets dialog.

**Make it production-ready**
- Atomic ticket generation under LockService(10000)
- Pure business-hours SLA math skipping weekends
- Distinct public and private message separation

**Limitations**
- Standard consumer Gmail quota allows 100 emails/day; Workspace accounts allow 1,500/day

**Security**
- Formula and CSV injection sanitization on all message bodies
- Private internal notes strictly segregated from customer outputs

**Performance**
- Queue list queries resolve in <40ms; ticket creation in <120ms

**Mockup:** [mockups/business/helpdesk-sla-portal.html](../mockups/business/helpdesk-sla-portal.html)

**Mappings:** [save-record](ui-mapping.md#save-record), [submit-form](ui-mapping.md#submit-form), [searchable-table](ui-mapping.md#searchable-table)

**Recipes:** [49-helpdesk-sla-ticket-portal.md](../recipes/49-helpdesk-sla-ticket-portal.md)

**Docs:** [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

## Advanced interactions

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Modals, drawers & menus](#modal-drawer-popover) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Command palette & shortcuts](#command-palette) | custom | sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Drag and drop](#drag-and-drop) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/kanban/kanban-board.html) |
| [Toasts, banners & alerts](#toasts-banners-alerts) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/notification-center.html) |
| [Confirmation dialogs for destructive actions](#confirm-dialog) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/crud-data-table.html) |
| [Search with suggestions](#autocomplete-search) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/tables/advanced-search-filter.html) |
| [Optimistic updates with rollback](#optimistic-ui) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/kanban/kanban-board.html) |
| [Background job progress & control](#background-job-progress) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/automation/automation-control-center.html) |
| [Execution log viewer](#execution-logs-viewer) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/automation/execution-logs-monitor.html) |
| [Polling & live refresh](#polling-live-refresh) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/automation/execution-logs-monitor.html) |
| [Notification center](#notification-center) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/notification-center.html) |
| [Users, roles & permissions](#user-roles-permissions) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/admin/user-management.html) |
| [Accessibility & keyboard navigation](#accessibility-keyboard) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/navigation/app-shell.html) |
| [Sign-in with app accounts (login ID + password)](#custom-auth-login) | custom | sidebar: **no** · dialog: **no** · webapp: **yes** · external: **limited** | [open](../mockups/admin/sign-in.html) |

### <a id="modal-drawer-popover"></a>Modals, drawers & menus

Accessible overlays: focus trap, Escape to close, focus returns to the trigger.

**Problem:** Focused tasks without losing context.

**UX:** Modal for decisions, drawer for details, menu for actions.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Forms, details, row actions

**Avoid when**
- Nested modals

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- UI.modal
- UI.drawer
- UI.menu (arrow keys)

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- Inside a sidebar, overlays are limited to the 300 px panel

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** —

**Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md)

**Docs:** [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

---

### <a id="command-palette"></a>Command palette & shortcuts

Ctrl/Cmd+K opens a searchable list of pages and actions; “?” lists shortcuts.

**Problem:** Power users move faster with the keyboard.

**UX:** Filter as you type, arrow keys, Enter runs, Esc closes.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **no** · dialog: **limited** · webapp: **yes** · external: **yes**

**Use when**
- Apps with many destinations/actions

**Avoid when**
- Sidebars

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- UI.shortcut
- aria-activedescendant

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- Shortcuts ignore typing in inputs

**Limitations**
- Browser/OS may reserve some key combos

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** [spa-navigation](ui-mapping.md#spa-navigation)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

---

### <a id="drag-and-drop"></a>Drag and drop

HTML5 DnD for reordering and moving, always with a keyboard/menu alternative.

**Problem:** Direct manipulation of order and status.

**UX:** Drop indicators; dragging card dims.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Boards, ordering, builders

**Avoid when**
- Touch-first apps without alternatives

**Apps Script services:** HtmlService

**Server functions**
- `api('tasks.move', …)`

**Client techniques**
- dragstart/dragover/drop
- Alt+Arrow keys

**Files:** `Board.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- HTML5 DnD is unreliable on touch devices

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/kanban/kanban-board.html](../mockups/kanban/kanban-board.html)

**Mappings:** [drag-drop-reorder](ui-mapping.md#drag-drop-reorder)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API)

---

### <a id="toasts-banners-alerts"></a>Toasts, banners & alerts

Non-blocking toasts (with Undo/Retry), inline alerts and dismissible banners.

**Problem:** Users need to know what happened.

**UX:** Success 4 s, errors 7 s with role=alert, actions inside toasts.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- After every action

**Avoid when**
- Critical decisions (use a modal)

**Apps Script services:** HtmlService, Spreadsheet.toast (Sheets native)

**Server functions**
- `—`

**Client techniques**
- UI.toast(msg, { type, action })
- .alert

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/navigation/notification-center.html](../mockups/navigation/notification-center.html)

**Mappings:** [in-app-notifications](ui-mapping.md#in-app-notifications)

**Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs)

---

### <a id="confirm-dialog"></a>Confirmation dialogs for destructive actions

Names what will happen and to what; danger-styled confirm.

**Problem:** Prevents accidental deletes and sends.

**UX:** Title states the action and object count; Cancel is default focus-safe.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Delete, send, archive

**Avoid when**
- Reversible actions (prefer Undo)

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- UI.confirm → Promise<boolean>

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/tables/crud-data-table.html](../mockups/tables/crud-data-table.html)

**Mappings:** [delete-record](ui-mapping.md#delete-record)

**Recipes:** [02-schema-driven-crud.md](../recipes/02-schema-driven-crud.md)

**Docs:** [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

---

### <a id="autocomplete-search"></a>Search with suggestions

Typeahead suggestions from the server with keyboard selection.

**Problem:** Find a record without knowing its exact name.

**UX:** Suggestions after 2 characters, debounced; Enter searches.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Customer/order lookup

**Avoid when**
- —

**Apps Script services:** HtmlService, SpreadsheetApp (via Db.gs), LockService (writes)

**Server functions**
- `api('records.list', { query: { search, pageSize: 6 } })`

**Client techniques**
- Combobox pattern
- Stale-response guard

**Files:** `Search.html`

**Connect to data**
- Add the table to SCHEMAS (templates/data/Schemas.gs) with fields, access rules and searchable fields.
- Run setupDatabase() once to create the sheet and headers.
- Call gasRun('records.list', { table, query }) from the page and render rows with UI.h (textContent).
- Deploy: bound sidebar/dialog via the menu, or a web app (Deploy → New deployment → Web app).

**Make it production-ready**
- —

**Limitations**
- Substring only

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- Debounce 200 ms

**Mockup:** [mockups/tables/advanced-search-filter.html](../mockups/tables/advanced-search-filter.html)

**Mappings:** [search-autocomplete](ui-mapping.md#search-autocomplete)

**Recipes:** [17-search-autocomplete.md](../recipes/17-search-autocomplete.md)

**Docs:** [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

---

### <a id="optimistic-ui"></a>Optimistic updates with rollback

Apply changes instantly, revert on server failure with a clear message.

**Problem:** Hides 0.3–1.5 s server latency.

**UX:** Instant change; on failure revert + toast + aria-live.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Status changes, moves, toggles

**Avoid when**
- Payments and irreversible actions

**Apps Script services:** HtmlService

**Server functions**
- `expectedUpdatedAt → CONFLICT`

**Client techniques**
- Snapshot + restore

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/kanban/kanban-board.html](../mockups/kanban/kanban-board.html)

**Mappings:** [optimistic-update](ui-mapping.md#optimistic-update)

**Recipes:** [06-client-server-calls.md](../recipes/06-client-server-calls.md)

**Docs:** [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication)

---

### <a id="background-job-progress"></a>Background job progress & control

Start jobs, watch progress, cancel, retry failures, see history and quota headroom.

**Problem:** Long tasks must not freeze the UI or die at 6 minutes.

**UX:** Run buttons, indeterminate bar while queued, percent while running, history table.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Bulk sends, syncs, imports

**Avoid when**
- Sub-second actions

**Apps Script services:** ScriptApp, LockService, MailApp.getRemainingDailyQuota()

**Server functions**
- `api('jobs.start' | 'jobs.get' | 'jobs.list' | 'jobs.cancel')`
- `api('triggers.list' | 'triggers.install')`
- `api('ops.quota' | 'ops.jobTypes')`

**Client techniques**
- Polling with back-off; pause when hidden

**Files:** `Jobs.gs`, `Triggers.gs`, `Ops.gs (modules: ops.*)`, `Ops.html`

**Connect to data**
- Run installTriggers() once from the service account.

**Make it production-ready**
- Idempotent steps
- maxAttempts

**Limitations**
- Trigger start latency
- Trigger runtime quotas

**Security**
- Admin routes only for triggers

**Performance**
- Each poll is an execution

**Mockup:** [mockups/automation/automation-control-center.html](../mockups/automation/automation-control-center.html)

**Mappings:** [long-running-task](ui-mapping.md#long-running-task), [job-status](ui-mapping.md#job-status), [scheduled-automation](ui-mapping.md#scheduled-automation)

**Recipes:** [10-checkpointed-batch-jobs.md](../recipes/10-checkpointed-batch-jobs.md), [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)

**Docs:** [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

---

### <a id="execution-logs-viewer"></a>Execution log viewer

Filterable app logs with details, error-rate chart and auto-refresh.

**Problem:** Diagnose problems without opening the script editor.

**UX:** Level filter, search, new rows highlighted, details drawer with JSON.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Admin/ops

**Avoid when**
- End users

**Apps Script services:** SpreadsheetApp, console

**Server functions**
- `api('logs.recent', { limit, level })`
- `Log.recent()`

**Client techniques**
- Visibility-aware polling with back-off

**Files:** `Log.gs`, `Logs.html`

**Connect to data**
- —

**Make it production-ready**
- Redact secrets

**Limitations**
- Capped sheet; full history in Cloud Logging

**Security**
- Admin only

**Performance**
- —

**Mockup:** [mockups/automation/execution-logs-monitor.html](../mockups/automation/execution-logs-monitor.html)

**Mappings:** [audit-log](ui-mapping.md#audit-log), [live-refresh](ui-mapping.md#live-refresh)

**Recipes:** [19-errors-logging.md](../recipes/19-errors-logging.md)

**Docs:** [Logging](https://developers.google.com/apps-script/guides/logging)

---

### <a id="polling-live-refresh"></a>Polling & live refresh

Near-real-time updates by polling only while visible, with back-off on errors.

**Problem:** Fresh data without a push channel.

**UX:** Auto-refresh toggle, “Updated hh:mm”, paused state when hidden.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Monitors, job progress

**Avoid when**
- Chat or live collaboration

**Apps Script services:** HtmlService

**Server functions**
- `Any read route`

**Client techniques**
- visibilitychange
- setTimeout with back-off

**Files:** `Logs.html`

**Connect to data**
- —

**Make it production-ready**
- 15–60 s intervals

**Limitations**
- No push in Apps Script

**Security**
- —

**Performance**
- Each poll = execution

**Mockup:** [mockups/automation/execution-logs-monitor.html](../mockups/automation/execution-logs-monitor.html)

**Mappings:** [live-refresh](ui-mapping.md#live-refresh)

**Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)

**Docs:** [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

---

### <a id="notification-center"></a>Notification center

In-app inbox grouped by day plus per-user delivery preferences.

**Problem:** Important events get lost in email.

**UX:** Unread/All, mark read, links to the related screen; preference matrix.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Multi-user apps

**Avoid when**
- —

**Apps Script services:** SpreadsheetApp (Db: _Notifications, _NotificationPrefs), MailApp (email channel)

**Server functions**
- `api('notifications.list' | 'notifications.markRead' | 'notifications.prefs.get' | 'notifications.prefs.save')`
- `NotificationsModule.notify(recipient, event, { title, body, link, kind })`

**Client techniques**
- aria-live

**Files:** `Notifications.gs`, `Schemas.gs`

**Connect to data**
- Copy templates/modules/Notifications.gs; call NotificationsModule.notify() from your own routes.

**Make it production-ready**
- Prune old notifications (pruneNotifications trigger)

**Limitations**
- No push
- WhatsApp channel needs an approved template per event

**Security**
- Filter by server identity
- Links limited to #…, ?… and https://

**Performance**
- —

**Mockup:** [mockups/navigation/notification-center.html](../mockups/navigation/notification-center.html)

**Mappings:** [in-app-notifications](ui-mapping.md#in-app-notifications), [user-preferences](ui-mapping.md#user-preferences)

**Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)

**Docs:** [Properties Service](https://developers.google.com/apps-script/guides/properties)

---

### <a id="user-roles-permissions"></a>Users, roles & permissions

Manage the _Users table; see a permission matrix generated from schemas.

**Problem:** Who can see and change what must be explicit.

**UX:** Inline role select, active switch, last-admin guard, matrix with “all/own/—”.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Any multi-user app

**Avoid when**
- —

**Apps Script services:** Session, CacheService, SpreadsheetApp

**Server functions**
- `api('users.list' | 'users.save' | 'permissions.matrix')`
- `Auth.context()`
- `Auth.require()`
- `Auth.invalidate()`

**Client techniques**
- Optimistic toggle with rollback

**Files:** `People.gs (modules: users.*, permissions.matrix)`, `Auth.gs`, `Schemas.gs (Users)`

**Connect to data**
- Run setupDatabase(); the first runner becomes admin.

**Make it production-ready**
- Log role changes
- Protect the _Users range

**Limitations**
- Sheet editors can bypass the app

**Security**
- Roles only as reliable as identity

**Performance**
- Role cache 5 min

**Mockup:** [mockups/admin/user-management.html](../mockups/admin/user-management.html)

**Mappings:** [user-identity-roles](ui-mapping.md#user-identity-roles), [row-level-security](ui-mapping.md#row-level-security)

**Recipes:** [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

### <a id="accessibility-keyboard"></a>Accessibility & keyboard navigation

Visible focus, skip link, ARIA patterns, keyboard alternatives for pointer interactions.

**Problem:** Everyone must be able to use the app.

**UX:** Tab order follows layout; Escape closes; arrow keys in composite widgets.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** intermediate · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Always

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- :focus-visible rings
- aria-live regions
- reduced-motion + forced-colors support

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- Test with keyboard only

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/navigation/app-shell.html](../mockups/navigation/app-shell.html)

**Mappings:** —

**Recipes:** [20-testing.md](../recipes/20-testing.md)

**Docs:** [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

### <a id="custom-auth-login"></a>Sign-in with app accounts (login ID + password)

Optional email/username + password sign-in for people without a Google account the app can see: sessions, lockout, reset codes by email, temporary passwords from admins.

**Problem:** Customers or staff without Google accounts; "Execute as me" web apps get a blank email for them.

**UX:** Sign-in screen over the page (page calls wait); forgot password with an 8-digit code; forced change of a temporary password; account menu with change password and sign out.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **yes** · external: **limited**

**Use when**
- Client portals
- Staff with personal email addresses
- Shared kiosks

**Avoid when**
- Staff in one Google Workspace domain (Google sign-in is safer)
- Sensitive data that needs 2-step verification or SSO (use an identity provider)

**Apps Script services:** Utilities (HMAC-SHA256, SHA-256, UUID), LockService, CacheService, MailApp (reset codes), SpreadsheetApp (_Credentials, _Sessions)

**Server functions**
- `api('auth.login' | 'auth.me' | 'auth.logout' | 'auth.changePassword' | 'auth.requestReset' | 'auth.resetPassword')`
- `api('accounts.setPassword' | 'accounts.unlock' | 'accounts.revokeSessions' | 'accounts.removePassword')`
- `Auth.context(token)`
- `measurePasswordHashing()`

**Client techniques**
- UI.signIn()
- UI.session (token in sessionStorage, sent as api()'s 3rd argument)
- gasRun waits for sign-in and retries once after a session ends
- UI.changePassword()

**Files:** `modules/Accounts.gs`, `Auth.gs`, `Api.gs`, `Schemas.gs (Credentials, Sessions)`, `AppShell.html`, `UiKit.html`

**Connect to data**
- Keep AUTH_MODE google, give yourself an app password on Users, then set AUTH_MODE both (or password) and deploy as Me with access "Anyone, even anonymous".

**Make it production-ready**
- Run measurePasswordHashing() and raise AUTH_PBKDF2_ITERATIONS
- Install the daily pruneSessions trigger
- Share the spreadsheet with as few people as possible

**Limitations**
- No second factor or SSO
- PBKDF2 iterations stay below OWASP guidance unless measured and raised (no bcrypt/Argon2 in Apps Script)
- How HtmlService isolates browser storage between scripts is not documented

**Security**
- Salted and peppered PBKDF2-HMAC-SHA256; only token hashes stored
- 5 wrong passwords lock the account 15 minutes; the same reply for unknown accounts
- Passwords of 15+ characters with a blocklist (NIST SP 800-63-4)

**Performance**
- One hash per sign-in (cost = iterations)
- Sessions cached 5 minutes

**Mockup:** [mockups/admin/sign-in.html](../mockups/admin/sign-in.html)

**Mappings:** [user-identity-roles](ui-mapping.md#user-identity-roles), [external-frontend](ui-mapping.md#external-frontend)

**Recipes:** [31-password-sign-in.md](../recipes/31-password-sign-in.md), [24-auth-roles-row-security.md](../recipes/24-auth-roles-row-security.md)

**Docs:** [Manifest: web app access and execute-as](https://developers.google.com/apps-script/manifest/web-app-api-executable) · [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) · [OWASP: Password storage cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [NIST SP 800-63B-4: Authentication (passwords)](https://pages.nist.gov/800-63-4/sp800-63b.html) · [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session)

---

## Design system

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Company branding (white-label)](#company-branding) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/admin/settings-configuration.html) |
| [Design tokens & light/dark themes](#design-tokens-themes) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/design-system/design-system.html) |
| [Badges, tags & avatars](#status-badges-avatars) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/design-system/design-system.html) |
| [Responsive breakpoints](#responsive-breakpoints) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/design-system/design-system.html) |
| [Focus, contrast & interaction states](#focus-contrast-states) | custom | sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/design-system/design-system.html) |

### <a id="company-branding"></a>Company branding (white-label)

App and company name, logo, brand colour, address, tax id, locale and currency set by admins and applied to every page, invoice and email.

**Problem:** One app for different companies, or a company that rebrands, without code changes.

**UX:** Settings → Branding with live preview; logo upload or URL; any colour adjusted for readable contrast in light and dark themes.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Any app you hand to a client or reuse for another business

**Avoid when**
- —

**Apps Script services:** PropertiesService, CacheService, SpreadsheetApp (_Assets sheet holds an uploaded logo), HtmlOutput.setTitle / setFaviconUrl

**Server functions**
- `getBranding_()`
- `appName_()`
- `api('settings.uploadLogo' | 'settings.removeLogo')`

**Client techniques**
- UI.brand.apply / current / set / palette / logo
- UI.format.locale() / currency()

**Files:** `Branding.gs`, `Config.gs (APP.BRAND)`, `modules/Settings.gs`, `AppShell.html`, `UiKit.html`

**Connect to data**
- Fill Settings → Branding, or set APP.NAME / APP.BRAND in Config.gs (tools/create-app.mjs writes them).

**Make it production-ready**
- Check one page at 390 px dark after changing the logo or colour

**Limitations**
- An uploaded logo cannot be the favicon (setFaviconUrl needs an image URL)
- Uploaded logo at most 48 KB

**Security**
- Admin-only upload, checked by magic bytes; SVG refused
- Stored values re-validated before they reach CSS, Intl or <img>

**Performance**
- Branding cached 10 minutes; cleared on save

**Mockup:** [mockups/admin/settings-configuration.html](../mockups/admin/settings-configuration.html)

**Mappings:** [app-settings](ui-mapping.md#app-settings)

**Recipes:** [30-company-branding.md](../recipes/30-company-branding.md)

**Docs:** [HtmlOutput (title, favicon, meta tags)](https://developers.google.com/apps-script/reference/html/html-output) · [Properties Service](https://developers.google.com/apps-script/guides/properties) · [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

### <a id="design-tokens-themes"></a>Design tokens & light/dark themes

CSS custom properties for color, type, spacing, radius, elevation; system/light/dark themes.

**Problem:** Consistent look and painless rebranding.

**UX:** Theme follows the OS or a stored choice; contrast checked live.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Every app

**Avoid when**
- —

**Apps Script services:** HtmlService include()

**Server functions**
- `<?!= include('UiKit') ?>`

**Client techniques**
- [data-theme] + prefers-color-scheme
- UI.theme.set()

**Files:** `UiKit.html (generated from mockups/shared/ui.css)`

**Connect to data**
- Include UiKit once per page.

**Make it production-ready**
- Re-check contrast after changing --primary

**Limitations**
- localStorage may be blocked

**Security**
- —

**Performance**
- No external fonts

**Mockup:** [mockups/design-system/design-system.html](../mockups/design-system/design-system.html)

**Mappings:** —

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates) · [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

### <a id="status-badges-avatars"></a>Badges, tags & avatars

Status badges (color + text), removable tags, initials avatars with stable colors.

**Problem:** Scannable status and identity in dense lists.

**UX:** Never color alone; tags removable with labelled buttons.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Tables, cards

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- UI.badge
- UI.avatar

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- Render data with textContent/UI.h — never build HTML strings from sheet data (stored XSS).

**Performance**
- —

**Mockup:** [mockups/design-system/design-system.html](../mockups/design-system/design-system.html)

**Mappings:** —

**Recipes:** —

**Docs:** [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

### <a id="responsive-breakpoints"></a>Responsive breakpoints

Layouts adapt at 1100/860/640 px; tables stack into cards on phones.

**Problem:** Same app on desktop, tablet and phone.

**UX:** No horizontal page scroll; 16 px gutters.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Web apps

**Avoid when**
- Sidebars are always narrow

**Apps Script services:** HtmlService

**Server functions**
- `addMetaTag('viewport', …)`

**Client techniques**
- CSS grid + media queries
- .table-stack

**Files:** `UiKit.html`

**Connect to data**
- Set the viewport via addMetaTag.

**Make it production-ready**
- Test at 390 px

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/design-system/design-system.html](../mockups/design-system/design-system.html)

**Mappings:** [web-app-page](ui-mapping.md#web-app-page)

**Recipes:** [05-templated-web-app.md](../recipes/05-templated-web-app.md)

**Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

---

### <a id="focus-contrast-states"></a>Focus, contrast & interaction states

Hover, focus, disabled, busy, error and selected states defined once.

**Problem:** Predictable, accessible interactions.

**UX:** 2px focus ring; aria-busy on loading buttons; aria-invalid on errors.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** basic · sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Always

**Avoid when**
- —

**Apps Script services:** HtmlService

**Server functions**
- `—`

**Client techniques**
- UI.busy
- UI.showFieldErrors

**Files:** `UiKit.html`

**Connect to data**
- —

**Make it production-ready**
- —

**Limitations**
- —

**Security**
- —

**Performance**
- —

**Mockup:** [mockups/design-system/design-system.html](../mockups/design-system/design-system.html)

**Mappings:** —

**Recipes:** [20-testing.md](../recipes/20-testing.md)

**Docs:** [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

## Limits & other architectures

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Real-time push / live collaboration](#realtime-websocket-push) | backend | sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes** | limitation |
| [Offline mode / installable PWA](#offline-pwa) | unsupported | sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes** | limitation |
| [Camera, QR scanning & geolocation](#camera-qr-scanner) | unsupported | sidebar: **no** · dialog: **no** · webapp: **limited** · external: **yes** | limitation |
| [Native mobile push notifications](#native-mobile-push) | backend | sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes** | limitation |
| [Large file uploads (tens of MB+)](#large-file-upload) | backend | sidebar: **no** · dialog: **limited** · webapp: **limited** · external: **yes** | limitation |
| [Rich text editor](#rich-text-editor) | library | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | limitation |
| [Maps & location pickers](#maps-location) | library | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | limitation |

### <a id="realtime-websocket-push"></a>Real-time push / live collaboration

Instant updates pushed to all users (chat, live cursors, live boards).

**Problem:** Collaboration without refresh.

**UX:** Changes appear for everyone within a second.

**Implementation:** Needs a separate backend or service · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**

**Use when**
- Chat, live dashboards for many viewers

**Avoid when**
- Most internal tools (polling is enough)

**Apps Script services:** None in Apps Script

**Server functions**
- `—`

**Client techniques**
- WebSocket/SSE to an external service

**Files:** —

**Connect to data**
- Use Firebase/Supabase Realtime (or similar) for live channels; Apps Script can still write data via UrlFetchApp.

**Make it production-ready**
- —

**Limitations**
- Apps Script has no websockets/SSE and cannot push to the browser.

**Security**
- —

**Performance**
- —

**No mockup:** Not possible in HTML Service. The closest supported pattern is visibility-aware polling — see execution-logs-monitor.html.

**Mappings:** [realtime-push](ui-mapping.md#realtime-push), [live-refresh](ui-mapping.md#live-refresh)

**Recipes:** [18-job-status-tracking.md](../recipes/18-job-status-tracking.md)

**Docs:** [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

---

### <a id="offline-pwa"></a>Offline mode / installable PWA

App works without network and installs like a native app.

**Problem:** Field staff with poor connectivity.

**UX:** Offline banner, queued changes sync later.

**Implementation:** Not supported in Apps Script · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**

**Use when**
- Field work

**Avoid when**
- —

**Apps Script services:** None

**Server functions**
- `—`

**Client techniques**
- Service worker (not available for HtmlService apps)

**Files:** —

**Connect to data**
- AppSheet (offline-capable) or a self-hosted PWA that syncs to Apps Script when online.

**Make it production-ready**
- —

**Limitations**
- HTML Service pages run in a sandboxed iframe on a Google domain; you cannot install your own service worker for them.

**Security**
- —

**Performance**
- —

**No mockup:** Unsupported in Apps Script HTML Service. Choose AppSheet or a self-hosted PWA.

**Mappings:** [offline-mode](ui-mapping.md#offline-mode)

**Recipes:** —

**Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions) · [AppSheet](https://about.appsheet.com/home/)

---

### <a id="camera-qr-scanner"></a>Camera, QR scanning & geolocation

Scan QR codes or capture photos/location in the browser.

**Problem:** Check-ins and inventory scanning on phones.

**UX:** Camera preview with scan result.

**Implementation:** Not supported in Apps Script · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **limited** · external: **yes**

**Use when**
- Check-in desks, stock counts

**Avoid when**
- —

**Apps Script services:** None

**Server functions**
- `—`

**Client techniques**
- getUserMedia / Geolocation (permission-policy dependent)

**Files:** —

**Connect to data**
- Test in your deployment; if blocked, use a standard file input with capture (opens the camera app) or an external page that posts to Apps Script.

**Make it production-ready**
- —

**Limitations**
- Unverified: camera/geolocation inside the HtmlService iframe depend on browser permission policy and are commonly blocked — test before committing.

**Security**
- —

**Performance**
- —

**No mockup:** Not demonstrated: support inside the HtmlService iframe is not documented. Use <input type="file" accept="image/*" capture> as the reliable fallback.

**Mappings:** [file-upload](ui-mapping.md#file-upload)

**Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)

**Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions)

---

### <a id="native-mobile-push"></a>Native mobile push notifications

Phone notifications when the app is closed.

**Problem:** Time-sensitive alerts.

**UX:** OS notification.

**Implementation:** Needs a separate backend or service · **Complexity:** advanced · sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**

**Use when**
- Urgent alerts

**Avoid when**
- —

**Apps Script services:** UrlFetchApp (to a push provider)

**Server functions**
- `—`

**Client techniques**
- —

**Files:** —

**Connect to data**
- Use WhatsApp/SMS/email from Apps Script, or a push provider (e.g. Firebase Cloud Messaging) through a backend.

**Make it production-ready**
- —

**Limitations**
- Apps Script web apps cannot register for web push.

**Security**
- —

**Performance**
- —

**No mockup:** Requires a separate service. WhatsApp templates (send-whatsapp) are the practical substitute.

**Mappings:** [send-whatsapp](ui-mapping.md#send-whatsapp)

**Recipes:** [16-email-whatsapp-messaging.md](../recipes/16-email-whatsapp-messaging.md)

**Docs:** [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)

---

### <a id="large-file-upload"></a>Large file uploads (tens of MB+)

Video, large PDFs, bulk image uploads.

**Problem:** Media-heavy workflows.

**UX:** Resumable uploads with pause/resume.

**Implementation:** Needs a separate backend or service · **Complexity:** advanced · sidebar: **no** · dialog: **limited** · webapp: **limited** · external: **yes**

**Use when**
- Media libraries

**Avoid when**
- —

**Apps Script services:** Google Picker (DocsUploadView), Drive API resumable upload

**Server functions**
- `—`

**Client techniques**
- Picker in a dialog
- Resumable upload from a backend-issued narrow token

**Files:** —

**Connect to data**
- Use Google Picker’s upload view in a dialog, or upload from an external page with a drive.file-scoped token issued by a backend.

**Make it production-ready**
- —

**Limitations**
- google.script.run payload limits are undocumented; base64 inflates size by a third.

**Security**
- Never hand the browser ScriptApp.getOAuthToken() with broad scopes

**Performance**
- —

**No mockup:** Beyond small files, use Google Picker or a backend-assisted resumable upload. The upload mockup shows the small-file path.

**Mappings:** [file-upload](ui-mapping.md#file-upload)

**Recipes:** [22-file-uploads-csv-import.md](../recipes/22-file-uploads-csv-import.md)

**Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) · [Advanced Drive service](https://developers.google.com/apps-script/advanced/drive)

---

### <a id="rich-text-editor"></a>Rich text editor

Formatted text editing (bold, lists, links).

**Problem:** Email templates, notes with formatting.

**UX:** Toolbar editor.

**Implementation:** Needs an external JavaScript library · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Template editing

**Avoid when**
- Plain notes

**Apps Script services:** HtmlService

**Server functions**
- `Store sanitized HTML`

**Client techniques**
- An editor library loaded over HTTPS (e.g. Quill) + sanitizer (e.g. DOMPurify)

**Files:** —

**Connect to data**
- Load the library from a CDN over HTTPS (IFRAME sandbox requirement) or inline it; sanitize HTML before saving and before rendering.

**Make it production-ready**
- Pin exact versions

**Limitations**
- Adds dependency weight

**Security**
- Stored HTML is an XSS vector — sanitize on save and on render

**Performance**
- —

**No mockup:** Needs an external library; not included in the dependency-free kit. See research/compatibility.md for vetted options.

**Mappings:** [submit-form](ui-mapping.md#submit-form)

**Recipes:** [07-validate-sanitize-inputs.md](../recipes/07-validate-sanitize-inputs.md)

**Docs:** [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions)

---

### <a id="maps-location"></a>Maps & location pickers

Interactive maps for addresses and service areas.

**Problem:** Field visits, delivery zones.

**UX:** Map with markers.

**Implementation:** Needs an external JavaScript library · **Complexity:** intermediate · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Location-heavy workflows

**Avoid when**
- —

**Apps Script services:** Maps service (geocoding, static maps) in Apps Script

**Server functions**
- `Maps.newGeocoder().geocode(address)`
- `Maps.newStaticMap()`

**Client techniques**
- Leaflet or Google Maps JavaScript API (API key)

**Files:** —

**Connect to data**
- Geocode server-side with the Maps service (quotas apply); render interactive maps with a library.

**Make it production-ready**
- —

**Limitations**
- Maps service quotas (geocode 1,000/day consumer)

**Security**
- Restrict API keys by referrer where possible

**Performance**
- —

**No mockup:** Needs a map library or API key; not part of the dependency-free kit.

**Mappings:** [external-api-data](ui-mapping.md#external-api-data)

**Recipes:** [12-http-retries-pagination.md](../recipes/12-http-retries-pagination.md)

**Docs:** [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

---

## Automation & jobs

| Component | Implementation | Contexts | Mockup |
|---|---|---|---|
| [Cold outreach engine & threading](#cold-email-engine) | custom | sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes** | [open](../mockups/automation/cold-email-portal.html) |

### <a id="cold-email-engine"></a>Cold outreach engine & threading

High-volume outbound campaign engine with RFC 2822 email threading and quote-stripping reply triage.

**Problem:** Daily email quotas block growth, and disconnected follow-up emails look automated and land in spam.

**UX:** Sequence queue, warmup progress bar, RFC 2822 threading badges, and quote-stripping reply triage inbox.

**Implementation:** Custom HTML/CSS/JS in HTML Service (this kit) · **Complexity:** advanced · sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**

**Use when**
- Cold B2B email outreach, multi-step drip sequences, high-volume lead nurturing

**Avoid when**
- Consent-based opt-in marketing blasts (use campaign-messaging)

**Apps Script services:** UrlFetchApp, LockService, Utilities, SpreadsheetApp

**Server functions**
- `api('outreach.list')`
- `api('outreach.replies')`
- `api('outreach.sendBatch')`
- `api('outreach.suppress')`

**Client techniques**
- Reply triage cards
- Quote toggle preview
- Jitter pacing

**Files:** `HostingerMail.gs`, `CampaignEngine.gs`, `ReplyScanner.gs`, `Schemas.gs`

**Connect to data**
- Configure HOSTINGER_MAIL_API_KEY in Script Properties.
- Verify SPF and DKIM on sender domain.

**Make it production-ready**
- 4.5-minute safety execution budget
- Business hours timezone gating (10 AM - 3 PM)

**Limitations**
- Provider daily send caps

**Security**
- Never email suppressed addresses
- Store API keys in Script Properties

**Performance**
- 15-45s anti-burst jitter between sends

**Mockup:** [mockups/automation/cold-email-portal.html](../mockups/automation/cold-email-portal.html)

**Mappings:** [send-email](ui-mapping.md#send-email), [long-running-task](ui-mapping.md#long-running-task), [job-status](ui-mapping.md#job-status)

**Recipes:** [41-high-volume-outreach-and-email-threading.md](../recipes/41-high-volume-outreach-and-email-threading.md)

**Docs:** [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

---

