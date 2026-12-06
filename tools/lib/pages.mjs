// Turns mockups into production Apps Script page templates (templates/frontend/pages/).
// Used by tools/build-catalog.mjs, so `build-catalog --check` fails when a page is stale.
//
// A page keeps the mockup's page CSS, its visible markup and its PAGE LOGIC block, and
// drops everything that only exists for the demo: the implementation notes JSON, the
// shared/mock.js + shared/shell.js scripts and the MOCK block. The production shell
// (templates/frontend/AppShell.html) provides the same KitShell.mount() the page logic
// calls; templates/frontend/UiKit.html provides UI, gasRun and Charts.

/** Mockups that become pages. name = ?page=Name and the file Page<Name>.html. */
export const PAGE_SPECS = [
  { mockup: 'dashboards/dashboard-kpi.html', name: 'Dashboard', title: 'Dashboard', section: 'Dashboards', icon: 'home', minRole: 'viewer' },
  { mockup: 'dashboards/dashboard-analytics.html', name: 'Analytics', title: 'Analytics', section: 'Dashboards', icon: 'chart', minRole: 'viewer' },
  { mockup: 'tables/crud-data-table.html', name: 'Customers', title: 'Customers', section: 'Records', icon: 'users', minRole: 'viewer' },
  { mockup: 'tables/advanced-search-filter.html', name: 'Search', title: 'Advanced search', section: 'Records', icon: 'filter', minRole: 'viewer' },
  { mockup: 'business/inventory-management.html', name: 'Inventory', title: 'Inventory', section: 'Records', icon: 'box', minRole: 'viewer' },
  { mockup: 'business/payment-tracker.html', name: 'Payments', title: 'Payments', section: 'Records', icon: 'card', minRole: 'viewer' },
  { mockup: 'kanban/kanban-board.html', name: 'Tasks', title: 'Tasks board', section: 'Work', icon: 'list', minRole: 'viewer' },
  { mockup: 'crm/crm-pipeline.html', name: 'Pipeline', title: 'Sales pipeline', section: 'Work', icon: 'chart', minRole: 'viewer' },
  { mockup: 'calendars/calendar-scheduler.html', name: 'Calendar', title: 'Calendar', section: 'Work', icon: 'calendar', minRole: 'viewer' },
  { mockup: 'business/approval-workflow.html', name: 'Approvals', title: 'Approvals', section: 'Work', icon: 'check', minRole: 'viewer' },
  { mockup: 'business/helpdesk-tickets.html', name: 'Helpdesk', title: 'Helpdesk tickets', section: 'Work', icon: 'mail', minRole: 'viewer' },
  { mockup: 'business/hr-portal.html', name: 'Hr', title: 'HR & leave portal', section: 'Work', icon: 'users', minRole: 'viewer' },
  { mockup: 'business/event-checkin.html', name: 'Events', title: 'Event check-in', section: 'Work', icon: 'check', minRole: 'viewer' },
  { mockup: 'business/ai-copilot.html', name: 'AiCopilot', title: 'AI Copilot', section: 'Work', icon: 'spark', minRole: 'viewer' },
  { mockup: 'business/whatsapp-panel.html', name: 'WhatsApp', title: 'WhatsApp', section: 'Work', icon: 'mail', minRole: 'editor' },
  { mockup: 'forms/multi-step-form.html', name: 'Register', title: 'Registration', section: 'Forms & files', icon: 'file', minRole: 'none' },
  { mockup: 'forms/dynamic-form-builder.html', name: 'FormBuilder', title: 'Form builder', section: 'Forms & files', icon: 'edit', minRole: 'admin' },
  { mockup: 'forms/file-upload-manager.html', name: 'Files', title: 'File uploads', section: 'Forms & files', icon: 'upload', minRole: 'viewer' },
  { mockup: 'forms/image-library.html', name: 'Images', title: 'Images', section: 'Forms & files', icon: 'image', minRole: 'viewer' },
  { mockup: 'automation/automation-control-center.html', name: 'Automations', title: 'Automations', section: 'Operations', icon: 'bolt', minRole: 'admin' },
  { mockup: 'automation/campaign-manager.html', name: 'Campaigns', title: 'Campaigns', section: 'Operations', icon: 'mail', minRole: 'editor' },
  { mockup: 'automation/execution-logs-monitor.html', name: 'Logs', title: 'Execution logs', section: 'Operations', icon: 'clock', minRole: 'admin' },
  { mockup: 'navigation/notification-center.html', name: 'Notifications', title: 'Notifications', section: 'Operations', icon: 'bell', minRole: 'customer' },
  { mockup: 'reports/report-builder.html', name: 'Reports', title: 'Report builder', section: 'Operations', icon: 'download', minRole: 'viewer' },
  { mockup: 'admin/user-management.html', name: 'Users', title: 'Users & roles', section: 'Admin', icon: 'users', minRole: 'admin' },
  { mockup: 'admin/settings-configuration.html', name: 'Settings', title: 'Settings', section: 'Admin', icon: 'settings', minRole: 'admin' },
  { mockup: 'portals/customer-portal.html', name: 'Portal', title: 'Customer portal', section: 'Portal', icon: 'users', minRole: 'customer' }
];

/** Demo-only mockups that intentionally have no page (see templates/README.md). */
export const NOT_PAGES = ['admin/sign-in.html', 'charts/chart-gallery.html', 'design-system/design-system.html', 'navigation/app-shell.html', 'navigation/sheets-sidebar.html', 'navigation/skills-panel.html'];

/**
 * Hand-written templates in templates/frontend/ and the mockup that runs their own code on the mock server
 * (they are not generated: their shapes differ from a page). `same` lists what must match, checked by
 * templateMockupDrift in tests/static.test.mjs: 'logic' = the PAGE LOGIC block is the template's script
 * (`script`: the file that holds it, if not the template); 'style' = the template's <style> is one of the
 * mockup's; 'markup' = the mockup's body markup without MOCKUP ONLY blocks is the template's; 'main' = the
 * content of the template's <main> appears in the mockup (a panel inside a simulated editor).
 */
export const TEMPLATE_MOCKUPS = [
  { mockup: 'tables/records-page.html', template: 'RecordsPage.html', same: ['style', 'markup', 'logic'] },
  { mockup: 'navigation/web-app.html', template: 'Index.html', script: 'App.html', same: ['style', 'markup', 'logic'] },
  { mockup: 'navigation/page-shell.html', template: 'AppShell.html', same: ['logic'] },
  { mockup: 'navigation/sheets-sidebar.html', template: 'Sidebar.html', same: ['main', 'logic'] }
];

const squash = (s) => s.replace(/\s+/g, ' ').trim();
const MOCKUP_ONLY = /[ \t]*<!-- MOCKUP ONLY\b[\s\S]*?<!-- \/MOCKUP ONLY -->[ \t]*\n?/g;

/** A template's <style> content, body markup (up to its script or include), <main> content and inline script. */
export function templateParts(html, scriptHtml) {
  const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const body = /<body\b(?:[^>"]|"[^"]*")*>/.exec(html); // data-boot="<?= bootJson ?>" holds a ">"
  const bodyStart = body ? body.index + body[0].length : -1;
  const ends = ['<script', '<?!='].map(t => html.indexOf(t, bodyStart)).filter(i => i >= 0);
  const markup = !body || !ends.length ? '' : html.slice(bodyStart, Math.min(...ends));
  const main = (markup.match(/<main\b[^>]*>([\s\S]*)<\/main>/) || [])[1] || '';
  const logic = ((scriptHtml || html).match(/<script>([\s\S]*)<\/script>/) || [])[1] || '';
  return { style: style.trim(), markup: markup.trim(), main: main.trim(), logic: logic.trim() };
}

/** A mockup's <style> blocks, body markup before its first script (MOCKUP ONLY blocks removed) and PAGE LOGIC code. */
export function mockupParts(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const styles = [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1].trim());
  const bodyStart = html.indexOf('>', html.indexOf('<body')) + 1;
  const markup = html.slice(bodyStart, html.indexOf('<script', bodyStart)).replace(MOCKUP_ONLY, '').trim();
  const marker = html.search(/\/\* -{5,} PAGE LOGIC[^\n]*\*\/\r?\n/);
  const logic = marker < 0 ? '' : html.slice(html.indexOf('\n', marker) + 1, html.indexOf('</script>', marker)).trim();
  return { styles, markup, logic };
}

/**
 * What differs between a hand-written template and its mockup (one of TEMPLATE_MOCKUPS); [] when they match.
 * @param {function(string):string} read reads a file relative to the kit root
 */
export function templateMockupDrift(spec, read) {
  const t = templateParts(read('templates/frontend/' + spec.template), spec.script ? read('templates/frontend/' + spec.script) : null);
  const m = mockupParts(read('mockups/' + spec.mockup));
  const where = 'mockups/' + spec.mockup + ' vs templates/frontend/' + (spec.script || spec.template) + ': ';
  const out = [];
  if (spec.same.includes('logic') && (!t.logic || m.logic !== t.logic)) out.push(where + 'the PAGE LOGIC block is not the template\'s script');
  if (spec.same.includes('style') && (!t.style || !m.styles.includes(t.style))) out.push(where + 'the template\'s <style> is not one of the mockup\'s');
  if (spec.same.includes('markup') && (!t.markup || squash(m.markup) !== squash(t.markup))) out.push(where + 'the body markup differs (MOCKUP ONLY blocks aside)');
  if (spec.same.includes('main') && (!t.main || !squash(m.markup).includes(squash(t.main)))) out.push(where + 'the content of the template\'s <main> is not in the mockup');
  return out;
}

const fileName = (spec) => 'Page' + spec.name;

/**
 * @param {object} spec one of PAGE_SPECS
 * @param {string} html the mockup source
 * @return {string} the page template
 */
export function buildPage(spec, html) {
  const fail = (msg) => { throw new Error(spec.mockup + ': ' + msg); };
  const byMockup = Object.fromEntries(PAGE_SPECS.map(s => [s.mockup, s]));
  const pageFor = (href) => {
    const target = byMockup[href.replace(/^\.\.\//, '')];
    if (!target) fail('links to ' + href + ', which is not a page (add it to PAGE_SPECS or remove the link)');
    return target;
  };

  // Page CSS from <head>.
  const head = html.slice(0, html.indexOf('</head>'));
  const css = [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1].replace(/^\n|\s+$/g, '')).join('\n');

  // Visible markup: everything in <body> before the first <script> (the notes JSON).
  const bodyOpen = html.indexOf('<body');
  const bodyStart = html.indexOf('>', bodyOpen) + 1;
  const firstScript = html.indexOf('<script', bodyStart);
  if (bodyOpen < 0 || firstScript < 0) fail('no <body> or no <script>');
  let markup = html.slice(bodyStart, firstScript).replace(/^\s*\n|\s+$/g, '');
  // Demo-only markup (e.g. a gallery of toasts) sits between <!-- MOCKUP ONLY … --> and <!-- /MOCKUP ONLY -->;
  // its script belongs in the MOCK block, which pages drop too.
  const opens = (markup.match(/<!-- MOCKUP ONLY\b/g) || []).length;
  if (opens !== (markup.match(/<!-- \/MOCKUP ONLY -->/g) || []).length) fail('unbalanced <!-- MOCKUP ONLY --> … <!-- /MOCKUP ONLY --> comments');
  markup = markup.replace(/[ \t]*<!-- MOCKUP ONLY\b[\s\S]*?<!-- \/MOCKUP ONLY -->[ \t]*\n?/g, '');
  if ((markup.match(/<main[\s>]/g) || []).length !== 1) fail('needs exactly one <main>');
  markup = markup.replace(/href="(\.\.\/[a-z-]+\/[a-z-]+\.html)"/g, (m, href) => 'href="<?= baseUrl ?>?page=' + pageFor(href).name + '" target="_top"');

  // PAGE LOGIC: from its marker comment to the end of that script.
  const marker = html.search(/\/\* -{5,} PAGE LOGIC/);
  if (marker < 0) fail('no "/* ---- PAGE LOGIC" marker');
  if (html.search(/\/\* -{5,} MOCK/) < 0) fail('no "/* ---- MOCK …" marker');
  let logic = html.slice(marker, html.indexOf('</script>', marker)).replace(/\s+$/, '');
  logic = logic.replace(/^\/\* -{5,} PAGE LOGIC[^\n]*\*\//, '/* ---------------- PAGE LOGIC (generated from mockups/' + spec.mockup + ') ---------------- */');
  logic = logic.replace(/MockServer\.navigate\('(\.\.\/[a-z-]+\/[a-z-]+\.html)'\)/g, (m, href) => "KitShell.go('" + pageFor(href).name + "')");
  logic = logic.replace(/location\.href = '(\.\.\/[a-z-]+\/[a-z-]+\.html)'/g, (m, href) => "KitShell.go('" + pageFor(href).name + "')");
  logic = logic.replace(/href: '(\.\.\/[a-z-]+\/[a-z-]+\.html)'/g, (m, href) => "href: KitShell.url('" + pageFor(href).name + "'), target: '_top'");

  for (const [what, text] of [['CSS', css], ['markup', markup], ['page logic', logic]]) {
    if (/\bMock(Server|Data)\b/.test(text)) fail(what + ' still uses MockServer/MockData — move that code into the MOCK block or the server');
    if (/\.\.\/[a-z-]+\/[a-z-]+\.html/.test(text)) fail(what + ' still links to another mockup file');
  }
  // Pages run in the HtmlService frame with <base target="_top">: every link targets the top window,
  // in-page ones too, and reloading the frame is unreliable (research/sources.md, gas-html-service).
  if (/href="#"|href: '#'/.test(markup + logic)) fail('has an href="#" placeholder link — use a button, or plain text');
  for (const m of markup.matchAll(/<a\b[^>]*\bhref="#[^"]+"[^>]*>/g)) if (!/\btarget="_self"/.test(m[0])) fail('in-page link without target="_self": ' + m[0]);
  for (const m of logic.matchAll(/h\('a', \{[^}]*\bhref: '#[^}]*\}/g)) if (!/target: '_self'/.test(m[0])) fail('in-page link without target: \'_self\': ' + m[0].slice(0, 80));
  if (/\blocation\.reload\s*\(/.test(logic)) fail('calls location.reload() — re-render the view or retry the call instead');
  if (/<\?/.test(css + logic) || /<\?(?!= baseUrl \?>)/.test(markup)) fail('contains "<?", which Apps Script templates would evaluate');
  if (/<\/script/i.test(logic) || /<\/style/i.test(css)) fail('contains a closing tag inside inline code');

  return [
    '<!DOCTYPE html>',
    '<!--',
    '  GENERATED by tools/build-catalog.mjs from mockups/' + spec.mockup + ' — edit the mockup, then rebuild.',
    '  Web app page "' + spec.name + '" (KIT_PAGES in KitPages.gs): open it with the /exec URL plus ?page=' + spec.name + '.',
    '  The server routes it calls are listed in the mockup\'s implementation notes.',
    '-->',
    '<html lang="en">',
    '<head>',
    '<base target="_top">',
    "<?!= include('UiKit'); ?>",
    "<?!= include('AppShell'); ?>",
    '<style>',
    css,
    '</style>',
    '</head>',
    '<body data-boot="<?= bootJson ?>">',
    markup,
    '<script>',
    logic,
    '</script>',
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

/** templates/frontend/pages/KitPages.gs: the page registry WebApp.gs reads. */
/**
 * @param {object[]=} specs pages to register (default: all of PAGE_SPECS)
 * @param {string=} by the tool named in the header comment
 */
export function buildRegistry(specs = PAGE_SPECS, by = 'tools/build-catalog.mjs from tools/lib/pages.mjs') {
  const q = (v) => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  // A spec may name its own file, table and layout (create-app: an own table's page is RecordsPage.html over that table).
  const lines = specs.map(s => '  ' + s.name + ': { file: ' + q(s.file || fileName(s)) + ', title: ' + q(s.title) + ', section: ' + q(s.section) + ', icon: ' + q(s.icon) + ', minRole: ' + q(s.minRole) +
    (s.table ? ', table: ' + q(s.table) : '') + (s.view ? ', view: ' + q(s.view) : '') + ' }');
  return [
    '/**',
    ' * KitPages.gs — GENERATED by ' + by + '. Do not edit here.',
    ' *',
    ' * The pages in templates/frontend/pages/, one per mockup. WebApp.gs looks a',
    ' * ?page=Name up in PAGES (your own pages) first, then in KIT_PAGES. In a',
    ' * project, copy this file with the Page*.html files you use and delete the',
    ' * entries you did not copy (they would show in the navigation and answer',
    ' * "not installed"). minRole only hides pages; every route checks roles again.',
    ' */',
    'const KIT_PAGES = {',
    lines.join(',\n'),
    '};',
    ''
  ].join('\n');
}

export function pageOutputs(read) {
  const out = {};
  for (const spec of PAGE_SPECS) out['templates/frontend/pages/' + fileName(spec) + '.html'] = buildPage(spec, read('mockups/' + spec.mockup));
  out['templates/frontend/pages/KitPages.gs'] = buildRegistry();
  return out;
}
