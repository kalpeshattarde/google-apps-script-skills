/**
 * WebApp.gs — the single doGet router plus spreadsheet menu, sidebar and dialog.
 *
 * A project has exactly one doGet. It routes:
 *   ?hub.mode=subscribe…  → Meta webhook verification (Webhook.gs)
 *   ?health=1             → JSON health check
 *   ?page=<name>          → an allowlisted HTML page (default Index)
 *
 * Deployment notes (developers.google.com/apps-script/guides/web):
 *  - Deploy → New deployment → Web app. Every code change needs a NEW VERSION
 *    on the existing deployment (Manage deployments → Edit → Version: New)
 *    to keep the same /exec URL. The /dev URL runs the latest saved code but
 *    only for people with edit access.
 *  - Avoid query parameters named "c" or "sid" (reserved; can cause HTTP 405).
 *  - Meta tags in HTML files are ignored; set viewport via addMetaTag below.
 */
// PAGES (this product's own pages) is defined in each app's Config.gs section, so this file is the same in
// every app (shared/kit/core/WebApp.gs). Entry: Name: { file, title, section, icon, minRole }.

function doGet(e) {
  const params = (e && e.parameter) || {};
  // Webhook.gs is optional: Meta verification only exists when it is in the project.
  if (params['hub.mode'] && typeof handleMetaVerification_ === 'function') return handleMetaVerification_(params);
  if (params.health === '1') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, time: new Date().toISOString() })).setMimeType(ContentService.MimeType.JSON);
  }

  autoSetup_({ reason: 'web app opened' }); // a fresh copy sets itself up; after an update, new sheets and columns are added
  const home = pageSpec_(APP.HOME_PAGE) ? APP.HOME_PAGE : 'Index';
  const name = pageSpec_(params.page) ? params.page : home;
  const page = pageSpec_(name);
  const ctx = Auth.context();
  // With password sign-in the server cannot see the session here (no cookies: the token lives in
  // the page), so a not-yet-signed-in visitor gets the page with its sign-in screen. The HTML holds
  // no data; every route still checks the role.
  const signInOnPage = authMode_() !== 'google' && ctx.role === 'none';
  if (!signInOnPage && !Auth.atLeast(ctx.role, page.minRole || 'none')) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">You do not have access to this page.</p>').setTitle(appName_());
  }
  return renderPage_(page.file, page.title, { page: name, minRole: page.minRole || 'none' }, ctx);
}

/**
 * A page by name: the project's PAGES first, then the generated KIT_PAGES
 * (templates/frontend/pages/KitPages.gs: one entry per page generated from a
 * mockup). Resolved at call time, so file order does not matter.
 * @return {{file:string, title:string, minRole:string, section:string=, icon:string=}|null}
 */
function pageSpec_(name) {
  if (typeof name !== 'string') return null;
  const has = (obj) => obj && Object.prototype.hasOwnProperty.call(obj, name);
  if (has(PAGES)) return Object.assign({ file: name }, PAGES[name]);
  if (typeof KIT_PAGES !== 'undefined' && has(KIT_PAGES)) return KIT_PAGES[name];
  return null;
}

/** Pages this user may open, for the navigation in AppShell.html. */
function navPages_(ctx) {
  const role = (ctx && ctx.role) || 'none';
  const out = [];
  const add = (src) => Object.keys(src || {}).forEach(name => {
    const p = src[name];
    if (p.nav === false || out.some(x => x.name === name) || !Auth.atLeast(role, p.minRole || 'none')) return;
    if (name === 'Index' && APP.HOME_PAGE && APP.HOME_PAGE !== 'Index') return; // another page is home: no "Home" duplicate
    out.push({ name: name, title: p.title || (name === 'Index' ? 'Home' : name), section: p.section || '', icon: p.icon || '' });
  });
  add(PAGES);
  if (typeof KIT_PAGES !== 'undefined') add(KIT_PAGES);
  return out;
}

/** The deployed web app URL (/exec, or /dev in a test deployment); '' outside a web app. */
function webAppUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/**
 * Evaluates an HTML template. `boot` is passed as a JSON string through a
 * printing scriptlet (<?= ?>) into a data attribute, which HTML-escapes it.
 * Never force-print (<?!= ?>) user-controlled data.
 * Templates also get `baseUrl` (for links between pages: <?= baseUrl ?>?page=Name).
 */
function renderPage_(file, title, boot, ctx) {
  const brand = getBranding_();
  let t;
  try {
    t = HtmlService.createTemplateFromFile('Index');
  } catch (err) {
    try {
      t = HtmlService.createTemplateFromFile(file);
    } catch (_) {
      return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Index.html not found.</p>').setTitle(brand.appName);
    }
  }
  const data = pageBoot_(boot, ctx, brand);
  t.baseUrl = data.baseUrl;
  t.bootJson = JSON.stringify(data);
  if (typeof extendPageTemplate_ === 'function') extendPageTemplate_(t); // optional per-app hook (Invoice Manager: document engine)
  const out = t.evaluate()
    .setTitle(title ? title + ' · ' + brand.appName : brand.appName)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT); // ALLOWALL only if you embed on another site, then add your own clickjacking protection
  // Favicon link tags inside HTML files are ignored; setFaviconUrl needs a URL whose
  // extension names the image type (HtmlOutput reference). An uploaded logo has no URL.
  if (/\.(png|ico|gif|jpe?g)(\?\S*)?$/i.test(brand.logoUrl)) out.setFaviconUrl(brand.logoUrl);
  return out;
}

/**
 * The JSON every page reads with UI.boot(): page name, navigation, user, branding
 * and sign-in mode. `extra` (at least { page }) wins over the defaults.
 * @return {{page:string, appName:string, baseUrl:string, brand:Object, auth:{mode:string}, pages:Array, user:Object}}
 */
function pageBoot_(extra, ctx, brand) {
  const b = brand || getBranding_();
  return Object.assign({
    appName: b.appName,
    baseUrl: webAppUrl_(),
    brand: b,
    auth: { mode: authMode_() },
    roles: APP.ROLES, // lowest → highest, so the client can compare a signed-in role with minRole
    pages: navPages_(ctx),
    timeZone: tz_(), // the business's time zone: pages show dates and work out "today" in it, as the server does
    user: ctx ? { email: ctx.email, role: ctx.role } : null
  }, extra || {});
}

/** Template partial include: <?!= include('Styles'); ?> (static project files only). */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ------------------------------------------------------------ editor UI

/** Simple trigger: adds the menu. Runs without authorization, max 30 s. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(APP.MENU_LABEL ? appName_() + ' — ' + APP.MENU_LABEL : appName_())
    .addItem('⚡ Set up the app', 'setupApp')
    .addItem('Open app in dialog', 'showDialog')
    .addSeparator()
    .addItem('Set up database sheets', 'setupDatabase')
    .addItem('🌱 Seed sample demo data', 'seedSampleData')
    .addItem('Install triggers', 'installTriggers')
    .addToUi();
}

/**
 * "⚡ Set up the app": everything a new copy needs, in one click: the sheets and columns (additions only), the
 * person who clicked as the first admin (when nobody is in _Users yet), and the hourly trigger that runs the
 * automations (briefings, reminders, clean-up: Automations in Triggers.gs); then the app opens. Safe to run again
 * at any time; it never turns on an automation an admin turned off. Owner or admin only (requireOwnerOrAdmin_).
 * @return {{changes: string[], admin: string, triggers: number, automations: number, triggerError: string}}
 */
function setupApp() {
  requireOwnerOrAdmin_();
  const setup = autoSetup_({ force: true, reason: 'Set up the app' });
  const out = { changes: setup.changes, admin: setup.admin, triggers: 0, automations: 0, triggerError: setup.error || '' };
  try {
    out.triggers = (Triggers.installAll() || []).length;
    out.automations = Automations.all_().filter(a => Automations.settings_(a).on).length;
  } catch (e) {
    out.triggerError = String(e && e.message || e);
  }
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(out.triggerError
      ? 'Sheets ready. The automations could not be scheduled: ' + out.triggerError
      : 'Sheets ready' + (out.admin ? ', ' + out.admin + ' is the admin' : '') + ', ' + out.automations + ' automation' + (out.automations === 1 ? '' : 's') +
        ' on (one hourly trigger). Change them under ⚡ Automations in the app.', appName_(), 10);
  } catch (e) { /* no spreadsheet UI (a script run from the editor) */ }
  try { showDialog(); } catch (e) { /* no spreadsheet UI */ }
  return out;
}

// ------------------------------------------------------------ automatic setup

// Once per execution (Apps Script starts every execution with fresh globals).
let AUTO_SETUP_DONE_ = false;
let AUTO_SETUP_REPAIRED_ = false;

/** Automatic setup is on unless the Script Property AUTO_SETUP is "off" (then only the menu items set up). */
function autoSetupEnabled_() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty('AUTO_SETUP') || 'on').trim().toLowerCase() !== 'off';
  } catch (e) {
    return false;
  }
}

/** A short fingerprint of the tables, sheets and columns this code needs: it changes when an update adds one. */
function schemaFingerprint_() {
  const text = JSON.stringify(Object.keys(SCHEMAS).sort().map(t => [t, SCHEMAS[t].sheet || t, Object.keys(SCHEMAS[t].fields).sort()]));
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16) + '-' + text.length;
}

/**
 * Brings the spreadsheet up to this code when it is behind: a copy nobody has set up, or the first run after an
 * update that needs new sheets or columns. No more "run Set up database sheets once after updating".
 *  - Additions only (Db.ensureSchema_): never a removed, renamed or rewritten column, never a data row.
 *  - On a copy with nobody in _Users, the person running it becomes the first admin, only when they are the account
 *    the script runs as (the owner in an "execute as me" web app; the person who clicked, in the spreadsheet), as
 *    the manual setup does. A web-app visitor who is not the owner never does.
 *  - Once per code version: the fingerprint of SCHEMAS is kept in the Script Property AUTO_SETUP_SCHEMA, so a
 *    normal request costs one property read. Off with the Script Property AUTO_SETUP = off.
 *  - Never throws: a failure (no edit access, a busy lock) is logged and the request goes on as before.
 * @param {{force?: boolean, reason?: string}=} opts force: check the sheets even when the fingerprint matches.
 * @return {{ran: boolean, changes: string[], admin: string, error: string}}
 */
function autoSetup_(opts) {
  const o = opts || {};
  const out = { ran: false, changes: [], admin: '', error: '' };
  if (!o.force && (AUTO_SETUP_DONE_ || !autoSetupEnabled_())) return out;
  try {
    const props = PropertiesService.getScriptProperties();
    const fp = schemaFingerprint_();
    if (!o.force && props.getProperty('AUTO_SETUP_SCHEMA') === fp) {
      AUTO_SETUP_DONE_ = true;
      return out;
    }
    Db.withLock_(() => {
      if (!o.force && props.getProperty('AUTO_SETUP_SCHEMA') === fp) return; // another request did it meanwhile
      out.changes = Db.ensureSchema_();
      out.admin = bootstrapFirstAdmin_();
      props.setProperty('AUTO_SETUP_SCHEMA', fp);
      out.ran = true;
    });
    AUTO_SETUP_DONE_ = true;
    if (out.changes.length || out.admin) {
      Log.info('setup', 'Automatic setup' + (o.reason ? ' (' + o.reason + ')' : ''), { changes: out.changes, admin: out.admin || undefined });
      Log.flush(); // the page and the dialog do not flush the log as api() does
    }
  } catch (e) {
    out.error = String(e && e.message || e);
    try { Log.warn('setup', 'Automatic setup did not finish: ' + out.error); Log.flush(); } catch (_) { /* nowhere to log */ }
  }
  return out;
}

/** Db.table_ found a sheet or a column missing: run the additions once in this execution. True when they ran. */
function autoSetupRepair_(problem) {
  if (AUTO_SETUP_REPAIRED_ || !autoSetupEnabled_()) return false;
  AUTO_SETUP_REPAIRED_ = true;
  return autoSetup_({ force: true, reason: problem }).ran;
}

/** With nobody in _Users: the person running this becomes admin if they are the account the script runs as. */
function bootstrapFirstAdmin_() {
  const users = getSpreadsheet_().getSheetByName(APP.USERS_SHEET);
  if (!users || users.getLastRow() >= 2) return '';
  const email = Auth.email_();
  if (!email || email !== effectiveEmail_()) return '';
  users.getRange(2, 1, 1, 3).setValues([[email, 'admin', true]]);
  Auth.invalidate();
  return email;
}

/**
 * Sidebar width is fixed by Google (about 300 px in practice); setWidth() is
 * documented for dialogs only. Design sidebar UIs for a narrow column.
 */
function showSidebar() {
  const brand = getBranding_();
  const html = HtmlService.createTemplateFromFile('Sidebar');
  html.bootJson = JSON.stringify({ page: 'Sidebar', appName: brand.appName, brand: brand });
  SpreadsheetApp.getUi().showSidebar(html.evaluate().setTitle(brand.appName));
}

/** Modal dialog; width/height apply to dialogs only. Does not pause server code. */
function showDialog() {
  autoSetup_({ reason: 'dialog opened' }); // a fresh copy sets itself up on first open; after an update, new sheets and columns are added
  const brand = getBranding_();
  let html;
  try {
    html = HtmlService.createTemplateFromFile('Index');
  } catch (e) {
    // Apps generated without the single-page Index.html: link to the web app instead
    // (its pages navigate with target=_top, which inside a dialog would replace the spreadsheet tab).
    const url = webAppUrl_();
    const body = url
      ? '<a href="' + escapeHtml_(url) + '" target="_blank" rel="noopener">Open ' + escapeHtml_(brand.appName) + ' in a new tab</a>'
      : 'Deploy the web app first: Deploy → New deployment → Web app.';
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<p style="font-family:sans-serif">' + body + '</p>').setWidth(380).setHeight(110), brand.appName);
    return;
  }
  // The page gets the same data as in the web app (who is signed in, their role, the business time zone),
  // so it shows the same screens here. Without it a page that asks "may this person see this?" finds nobody
  // signed in and tells the owner they have no access. Menu functions run as the person who clicked.
  let ctx;
  try { ctx = Auth.context(); } catch (e) { ctx = { email: '', role: 'none', via: '' }; }
  const data = pageBoot_({ page: 'Dialog' }, ctx, brand);
  html.baseUrl = data.baseUrl;
  html.bootJson = JSON.stringify(data);
  if (typeof extendPageTemplate_ === 'function') extendPageTemplate_(html); // the same optional per-app hook as renderPage_
  SpreadsheetApp.getUi().showModalDialog(html.evaluate().setWidth(1000).setHeight(680), brand.appName);
}
