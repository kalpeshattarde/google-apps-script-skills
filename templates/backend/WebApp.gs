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
 *  - Who may open the app is decided by Google before doGet runs: "Sorry, unable to open
 *    the file" comes from the deployment's "Who has access", a /dev link, or a browser
 *    signed in to several Google accounts — no code here can change it (skill
 *    gas-web-app-access). Page requests pin the app's ids (pinAppIds_, Config.gs).
 *  - Embedding on Google Sites: set APP.ALLOW_EMBED = true or Script Property ALLOW_EMBED=true
 *    so xFrameOptionsMode_() returns XFrameOptionsMode.ALLOWALL (skill gas-google-sites).
 */
// Top-level constants must not read other files' constants (load order is not
// guaranteed across files), so titles come from appName_() (Branding.gs) at request time.
const PAGES = {
  Index: { title: '', minRole: 'none' }
  // Admin: { title: 'Admin', minRole: 'admin' }
};

function doGet(e) {
  const params = (e && e.parameter) || {};
  // Webhook.gs is optional: Meta verification only exists when it is in the project.
  if (params['hub.mode'] && typeof handleMetaVerification_ === 'function') return handleMetaVerification_(params);
  if (params.health === '1') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, time: new Date().toISOString() })).setMimeType(ContentService.MimeType.JSON);
  }

  // The active spreadsheet of a web app is the script's own container, so ids pinned here are right.
  pinAppIds_();
  const home = pageSpec_(APP.HOME_PAGE) ? APP.HOME_PAGE : 'Index';
  const requested = pageSpec_(params.page) ? params.page : '';
  const ctx = Auth.context();
  // With password sign-in the server cannot see the session here (no cookies: the token lives in
  // the page), so a not-yet-signed-in visitor gets the page with its sign-in screen. The HTML holds
  // no data; every route still checks the role.
  const signInOnPage = authMode_() !== 'google' && ctx.role === 'none';
  const mayOpen = (spec) => signInOnPage || Auth.atLeast(ctx.role, (spec && spec.minRole) || 'none');
  let name = requested || home;
  // The app's link opens the home page. Someone below its role (a customer, when the home page is for
  // staff) gets the first page they may open instead of a dead end; a page asked for by name is not swapped.
  if (!requested && !mayOpen(pageSpec_(name))) {
    const first = navPages_(ctx)[0];
    if (first) name = first.name;
  }
  const page = pageSpec_(name);
  if (!mayOpen(page)) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">You do not have access to this page.</p>')
      .setTitle(appName_())
      .setXFrameOptionsMode(xFrameOptionsMode_());
  }
  // A page over one table (RecordsPage.html for an own table) learns which one, and its layout, from its registry entry.
  return renderPage_(page.file, page.title, Object.assign({ page: name, minRole: page.minRole || 'none' },
    page.table ? { table: String(page.table) } : {}, page.view === 'cards' ? { view: 'cards' } : {}), ctx);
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

/**
 * This request's web app URL (/exec, or /dev in a test deployment: getUrl() "returns the
 * development mode url" there); '' outside a web app. For links between pages only.
 */
function webAppUrl_() {
  try {
    const raw = ScriptApp.getService().getUrl() || '';
    return typeof cleanAppUrl_ === 'function' ? cleanAppUrl_(raw) : raw;
  } catch (e) {
    return '';
  }
}

/**
 * The link to give people — in emails, messages, the "Open app" dialog: the pinned
 * WEB_APP_URL (Config.gs), else this request's URL when it is /exec. Never /dev, which
 * opens only for people with edit access and shows everyone else "Sorry, unable to open
 * the file". '' until the app has been deployed and opened through /exec once.
 * @return {string}
 */
function publicAppUrl_() {
  return appIds_().webAppUrl || execUrl_(webAppUrl_());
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
    t = HtmlService.createTemplateFromFile(file);
  } catch (err) {
    // Listed in PAGES/KIT_PAGES, but the HTML file was not copied into this project.
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">This page is not installed in this project.</p>')
      .setTitle(brand.appName)
      .setXFrameOptionsMode(xFrameOptionsMode_());
  }
  const data = pageBoot_(boot, ctx, brand);
  t.baseUrl = data.baseUrl;
  t.bootJson = JSON.stringify(data);
  const out = t.evaluate()
    .setTitle(title ? title + ' · ' + brand.appName : brand.appName)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(xFrameOptionsMode_()); // DEFAULT unless APP.ALLOW_EMBED / ALLOW_EMBED enables ALLOWALL for Google Sites etc.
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
  const rawUrl = webAppUrl_();
  const baseUrl = typeof cleanAppUrl_ === 'function' ? cleanAppUrl_(rawUrl) : rawUrl;
  return Object.assign({
    appName: b.appName,
    baseUrl: baseUrl,
    brand: b,
    auth: { mode: authMode_() },
    roles: APP.ROLES, // lowest → highest, so the client can compare a signed-in role with minRole
    pages: navPages_(ctx),
    user: ctx ? { email: ctx.email, role: ctx.role } : null
  }, extra || {});
}

/**
 * Frame option for HtmlOutput: DEFAULT blocks cross-origin iframes (clickjacking protection).
 * Set APP.ALLOW_EMBED (Config.gs) or Script Property ALLOW_EMBED=true to emit ALLOWALL for
 * embedding in Google Sites or external portals (XFrameOptionsMode reference).
 * @return {GoogleAppsScript.HTML.XFrameOptionsMode}
 */
function xFrameOptionsMode_() {
  const raw = typeof getSetting_ === 'function' ? String(getSetting_('ALLOW_EMBED', '')).trim().toLowerCase() : '';
  const allow = raw
    ? (raw === 'true' || raw === '1' || raw === 'yes' || raw === 'allowall')
    : !!(typeof APP !== 'undefined' && APP.ALLOW_EMBED);
  return allow ? HtmlService.XFrameOptionsMode.ALLOWALL : HtmlService.XFrameOptionsMode.DEFAULT;
}

/** Template partial include: <?!= include('Styles'); ?> (static project files only). */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ------------------------------------------------------------ editor UI

/** Simple trigger: adds the menu. Runs without authorization, max 30 s. */
function onOpen() {
  try { pinAppIds_(); } catch (e) { /* simple trigger may run in limited auth */ }
  SpreadsheetApp.getUi()
    .createMenu(appName_())
    .addItem('Open app sidebar', 'showSidebar')
    .addItem('Open app in dialog', 'showDialog')
    .addSeparator()
    .addItem('Set up database sheets', 'setupDatabase')
    .addItem('Install triggers', 'installTriggers')
    .addItem('Sync app IDs & properties', 'syncAppIds')
    .addToUi();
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
  const brand = getBranding_();
  let html;
  try {
    html = HtmlService.createTemplateFromFile('Index');
  } catch (e) {
    // Apps generated without the single-page Index.html: link to the web app instead
    // (its pages navigate with target=_top, which inside a dialog would replace the spreadsheet tab).
    const url = publicAppUrl_();
    const body = url
      ? '<a href="' + escapeHtml_(url) + '" target="_blank" rel="noopener">Open ' + escapeHtml_(brand.appName) + ' in a new tab</a>'
      : 'Deploy the web app first (Deploy → New deployment → Web app), then open its /exec URL once.';
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<p style="font-family:sans-serif">' + body + '</p>').setWidth(380).setHeight(110), brand.appName);
    return;
  }
  html.bootJson = JSON.stringify({ page: 'Dialog', appName: brand.appName, brand: brand });
  SpreadsheetApp.getUi().showModalDialog(html.evaluate().setWidth(1000).setHeight(680), brand.appName);
}
