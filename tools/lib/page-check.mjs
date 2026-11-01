// Page check: opens every page of an app project in headless Chrome or Edge, through the local deployment
// emulator (tools/lib/gas-local.mjs: the project's own .gs files on the kit's fakes, real google.script.run
// round trips with Apps Script's rules — a Date in a return value arrives as null, "_" functions can't be
// called), as each person asked for, at each screen size, and reports what would show up as an error:
//   errors   — script exceptions, console.error, failed loads, failed server calls (api() error envelopes
//              and google.script.run failures), errors the page reported itself (UI.errors), error states on
//              the page, horizontal scroll, text such as "undefined", "NaN" or "[object Object]"
//   warnings — inputs without a label, buttons and links without a name, images without alt, duplicate ids,
//              ResizeObserver loops
// Used by tools/page-check.mjs and the gas-frontend-quality skill. Nothing is sent anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { LocalProject, createLocalServer } from './gas-local.mjs';
import { launch, findBrowser } from '../../tests/lib/cdp.mjs';

export const DEFAULT_SIZES = [{ width: 1366, height: 900, theme: 'light' }, { width: 390, height: 844, theme: 'dark' }];

// Counts google.script.run calls in flight (the emulator's client shim posts to /__gas/…) and records
// the ones that failed: a transport failure, or an api() envelope with ok: false. Also keeps what the page
// reported itself (UI.errors → api('client.error')): errors the browser raises as events, not exceptions.
const CALL_WATCH = `(function () {
  var pc = window.__pageCheck = { inflight: 0, last: Date.now(), failed: [], reported: [] };
  var orig = window.fetch;
  window.fetch = function (url, init) {
    var u = String(url && url.url ? url.url : url);
    if (u.indexOf('/__gas/') === -1) return orig.apply(this, arguments);
    var sent = null;
    try { sent = JSON.parse((init && init.body) || 'null'); } catch (e) { sent = null; }
    var fn = sent && sent.fn ? String(sent.fn) : '';
    var action = fn === 'api' && sent.args && typeof sent.args[0] === 'string' ? sent.args[0] : '';
    if (action === 'client.error' && sent.args[1]) pc.reported.push(sent.args[1]);
    pc.inflight++; pc.last = Date.now();
    var done = function () { pc.inflight--; pc.last = Date.now(); };
    return orig.apply(this, arguments).then(function (res) {
      res.clone().json().then(function (j) {
        if (!j || !j.ok) pc.failed.push({ fn: fn, action: action, message: j && j.error ? j.error.message : 'no reply' });
        else if (j.value && j.value.ok === false && j.value.error) pc.failed.push({ fn: fn, action: action, code: j.value.error.code, message: j.value.error.message });
      }).catch(function () {}).then(done, done);
      return res;
    }, function (e) { done(); throw e; });
  };
})();`;

// What the page shows, read once it has settled. Exported for pages opened some other way (standalone previews).
export const DOM_CHECKS = `(function () {
  var visible = function (el) { return !!(el.offsetParent || el.getClientRects().length) && !el.closest('[hidden],[inert]'); };
  // Reachable by a screen reader: hidden from assistive technology on purpose (a file input opened by a labelled button) is fine.
  var exposed = function (el) { return visible(el) && !el.closest('[aria-hidden="true"]'); };
  var name = function (el) {
    return (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim() ||
      (el.getAttribute('aria-labelledby') ? 'labelled' : '') || (el.textContent || '').trim() ||
      Array.prototype.map.call(el.querySelectorAll('img[alt]'), function (i) { return i.alt; }).join('').trim();
  };
  var describe = function (el) {
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.name ? '[name=' + el.name + ']' : '') +
      (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var text = document.body ? document.body.innerText : '';
  var bad = text.match(/\\bundefined\\b|\\bNaN\\b|\\[object Object\\]|\\bInfinity\\b/g) || [];
  var ids = {};
  all('[id]').forEach(function (el) { ids[el.id] = (ids[el.id] || 0) + 1; });
  return {
    // Every kit page carries its boot data (renderPage_ in WebApp.gs); without it doGet failed and the
    // browser got an error page instead — which has no script errors or layout problems of its own.
    booted: !!(document.body && document.body.hasAttribute('data-boot')),
    bodyText: document.body ? (document.body.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 200) : '',
    // clientWidth, not innerWidth: at phone size Chrome widens innerWidth to fit content that is too wide.
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    width: document.documentElement.scrollWidth,
    errorStates: all('.error-state, .alert-danger').filter(visible).map(function (el) { return (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 160); }),
    signIn: !!document.querySelector('.signin'),
    badText: bad.filter(function (v, i) { return bad.indexOf(v) === i; }),
    unlabeled: all('input, select, textarea').filter(function (el) {
      return exposed(el) && ['hidden', 'submit', 'button', 'reset', 'image'].indexOf(el.type) === -1 &&
        !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title;
    }).map(describe),
    nameless: all('button, a[href], [role=button]').filter(function (el) { return exposed(el) && !name(el); }).map(describe),
    noAlt: all('img:not([alt])').filter(visible).map(function (el) { return describe(el) + ' ' + String(el.getAttribute('src') || '').slice(0, 60); }),
    duplicateIds: Object.keys(ids).filter(function (k) { return ids[k] > 1; }),
    // References to ids that are not on the page: the label or description silently goes nowhere.
    brokenRefs: all('label[for]').filter(function (el) { return !document.getElementById(el.getAttribute('for')); }).map(function (el) { return 'label for="' + el.getAttribute('for') + '"'; })
      .concat(all('[aria-labelledby], [aria-describedby], [aria-controls]').reduce(function (out, el) {
        ['aria-labelledby', 'aria-describedby', 'aria-controls'].forEach(function (a) {
          (el.getAttribute(a) || '').split(/\\s+/).filter(Boolean).forEach(function (id) { if (!document.getElementById(id)) out.push(describe(el) + ' ' + a + '="' + id + '"'); });
        });
        return out;
      }, [])),
    // A <button> in a <form> without a type submits the form when clicked.
    untypedButtons: all('form button:not([type])').map(describe),
    positiveTabindex: all('[tabindex]').filter(function (el) { return Number(el.getAttribute('tabindex')) > 0; }).map(describe)
  };
})()`;

/** The property named in the kit's message for a missing Script Property (getSecret_ in Config.gs), or ''. */
const missingProperty = (text) => (/Missing Script Property "([^"]+)"/.exec(String(text || '')) || [])[1] || '';

/**
 * What the server logged for an INTERNAL error: the page only gets "Reference: <requestId>" (Api.gs hides
 * internals from people), but Log.error wrote the real error with that id to _Logs — here in memory.
 */
export function serverError(project, message) {
  const ref = (/Reference: ([A-Za-z0-9-]+)/.exec(String(message || '')) || [])[1];
  const sheet = ref && project.state.spreadsheet.getSheetByName('_Logs');
  if (!sheet || sheet.getLastRow() < 2) return '';
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const hit = rows.reverse().find(r => r.some(c => String(c).includes(ref)));
  if (!hit) return '';
  const details = String(hit[hit.length - 1] || '');
  const m = /"error":"((?:[^"\\]|\\.)*)"/.exec(details);
  return ' — server log: ' + (m ? JSON.parse('"' + m[1] + '"') : details.slice(0, 200));
}

/** Adds people with these roles to the app's _Users sheet (role@example.com), so pages can be opened as them. */
function addUsers(project, roles) {
  const sheet = project.state.spreadsheet.getSheetByName('_Users');
  if (!sheet) throw new Error('The project has no _Users sheet after setupDatabase(): page-check needs a kit app (made by create-app).');
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const now = new Date();
  for (const role of roles) {
    const email = role + '@example.com';
    if (sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues().some(r => String(r[headers.indexOf('email')]).toLowerCase() === email)) continue;
    const row = { email, role, active: true, name: role[0].toUpperCase() + role.slice(1) + ' (page check)', createdAt: now, updatedAt: now };
    sheet.appendRow(headers.map(h => (h in row ? row[h] : '')));
  }
  project.state.cache.clear(); // Auth caches the user list (CacheService)
}

/**
 * Checks every page an app shows each person.
 * @param {string} projectDir an app project (src/ with appsscript.json), e.g. made by create-app
 * @param {{roles?: string[], pages?: string[], sizes?: Array<{width:number,height:number,theme:string}>,
 *   setup?: string[], props?: Object<string, string>, settleMs?: number, timeoutMs?: number, onLoad?: function}} opts
 *   roles: 'owner' is the project owner (the first admin); others get role@example.com. Default owner and viewer.
 *   setup: functions run once as the owner before checking (default: addSampleRows when the project has it).
 * @return {Promise<{loads: Array, problems: number, errors: number, warnings: number, notes: string[]}>}
 */
export async function checkProject(projectDir, opts = {}) {
  if (!findBrowser()) throw new Error('No Chrome or Edge found (set BROWSER=/path/to/chrome).');
  const roles = opts.roles && opts.roles.length ? opts.roles : ['owner', 'viewer'];
  const sizes = opts.sizes && opts.sizes.length ? opts.sizes : DEFAULT_SIZES;
  const settleMs = opts.settleMs || 500;
  const timeoutMs = opts.timeoutMs || 15000;
  const notes = [];
  const project = new LocalProject(projectDir, { persist: false, badge: false });
  project.firstRun();
  const code = project.headCode();
  const has = (fn) => project.hasFunction(code, fn);
  const setup = opts.setup || (has('addSampleRows') ? ['addSampleRows'] : []);
  for (const fn of setup) {
    if (!has(fn)) throw new Error('The project has no function ' + fn + ' (--setup).');
    project.runFunction(fn);
    notes.push('Ran ' + fn + '() as the owner first.');
  }
  addUsers(project, roles.filter(r => r !== 'owner' && r !== 'anonymous'));
  // Script Properties for this run only (the emulator keeps them in memory): ids and settings the pages need.
  Object.keys(opts.props || {}).forEach(k => project.state.scriptProps.set(k, String(opts.props[k])));
  const deployment = project.deploy({ description: 'page check' }).deployment.id;
  const server = createLocalServer(project);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  project.baseUrl = base;
  const exec = base + '/macros/s/' + deployment + '/exec';
  const browser = await launch();
  const loads = [];
  try {
    for (const role of roles) {
      // 'anonymous': no Google account (the emulator's header value) — what a visitor sees before signing in.
      const user = role === 'owner' ? project.owner : role === 'anonymous' ? 'anonymous' : role + '@example.com';
      let pages = null;
      for (const size of sizes) {
        const p = await browser.newPage({ width: size.width, height: size.height, mobile: size.width < 600 });
        try {
          await p.send('Network.enable');
          await p.send('Network.setExtraHTTPHeaders', { headers: { 'X-Gas-Local-User': user } });
          await p.setTheme(size.theme || 'light');
          await p.addScript(CALL_WATCH);
          if (!pages) {
            // The pages this person sees: the app's own navigation (boot data of the home page).
            await p.goto(exec, settleMs);
            const boot = await p.eval('(function () { try { return JSON.parse(document.body.getAttribute("data-boot") || "{}"); } catch (e) { return {}; } })()');
            pages = (boot.pages || []).map(x => x.name).filter(Boolean);
            if (opts.pages && opts.pages.length) pages = pages.filter(n => opts.pages.includes(n));
            if (!pages.length) notes.push(role + ' (' + user + '): the app shows no pages to this person.');
          }
          for (const name of pages) {
            p.errors.length = 0;
            await p.goto(exec + '?page=' + encodeURIComponent(name), 50);
            const t0 = Date.now();
            // Settled: no server call in flight for settleMs, or the time limit.
            for (;;) {
              const s = await p.eval('window.__pageCheck ? { n: window.__pageCheck.inflight, last: window.__pageCheck.last } : { n: 0, last: 0 }');
              if (s.n === 0 && Date.now() - s.last >= settleMs && Date.now() - t0 >= settleMs) break;
              if (Date.now() - t0 > timeoutMs) { notes.push(name + ' as ' + role + ': still busy after ' + timeoutMs + ' ms; checked anyway.'); break; }
              await p.wait(100);
            }
            const dom = await p.eval(DOM_CHECKS);
            const watched = await p.eval('window.__pageCheck ? { failed: window.__pageCheck.failed, reported: window.__pageCheck.reported } : { failed: [], reported: [] }');
            const problems = problemsOf({ scriptErrors: p.errors, failed: watched.failed, reported: watched.reported, dom, width: size.width, serverError: (m) => serverError(project, m), signInExpected: role === 'anonymous' });
            const load = { page: name, role, user, width: size.width, theme: size.theme || 'light', problems };
            loads.push(load);
            if (opts.onLoad) opts.onLoad(load);
          }
        } finally {
          await p.close();
        }
      }
    }
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  const all = loads.flatMap(l => l.problems);
  return { loads, problems: all.length, errors: all.filter(x => x.level === 'error').length, warnings: all.filter(x => x.level === 'warning').length, notes };
}

/**
 * The problems of one page load, from what the browser saw: errors (the person would hit them) and warnings.
 * Pure, so its rules are tested without a browser.
 * @param {{scriptErrors?: string[], failed?: Array<{fn?:string, action?:string, code?:string, message?:string}>,
 *   reported?: Array<{kind?:string, message?:string, source?:string, line?:number}>,
 *   dom: Object, width: number, serverError?: function(string): string}} seen dom: the result of DOM_CHECKS;
 *   reported: what the page sent to client.error (UI.errors)
 * @return {Array<{level: 'error'|'warning', kind: string, message: string}>}
 */
export function problemsOf({ scriptErrors = [], failed = [], reported = [], dom, width, serverError: logged = () => '', signInExpected = false }) {
  const problems = [];
  const err = (kind, message) => problems.push({ level: 'error', kind, message });
  const warn = (kind, message) => problems.push({ level: 'warning', kind, message });
  if (!dom.booted) err('render', 'the page did not render (doGet failed or returned something else): ' + (dom.bodyText || '(empty page)'));
  [...new Set(scriptErrors)].forEach(e => err('script', e));
  // What the page reported itself: an error event that was no exception still put the "Something went wrong"
  // message on screen. Failed calls are listed below from the calls themselves; exceptions are listed above.
  reported.forEach(r => {
    const message = String(r.message || '').replace(/^Uncaught\s+/, '');
    if (r.kind === 'call' || !message) return;
    if (r.kind === 'resize') return warn('resize', 'a ResizeObserver loop: the layout changed while it was being measured and settled a frame later, so the page may jump — do the resize work in requestAnimationFrame (MDN)');
    if (scriptErrors.some(e => e.includes(message))) return;
    err('script', 'the page reported: ' + message + (r.source ? ' (' + String(r.source).split('/').pop() + (r.line ? ':' + r.line : '') + ')' : ''));
  });
  // A Script Property the app needs but this run doesn't have is set-up, not a code error: say which one, so
  // it can be set in the app (and here with --prop) — without it the page fails for everyone.
  const needs = new Set();
  failed.forEach(f => {
    const prop = f.code === 'CONFIG' && missingProperty(f.message);
    if (prop) needs.add(prop);
    else err('call', (f.action ? 'api ' + f.action : f.fn || 'google.script.run') + ' → ' + (f.code ? f.code + ': ' : '') + f.message + logged(f.message));
  });
  needs.forEach(prop => warn('setup', 'the page needs the Script Property ' + prop + ' — set it in the app; here: --prop ' + prop + '=<value>'));
  dom.errorStates.filter(t => !missingProperty(t)).forEach(t => err('error state', t || '(an error box with no text)'));
  if (dom.signIn && !signInExpected) err('sign-in', 'the page asks this person to sign in (password sign-in): page-check opens pages with Google identities');
  if (dom.overflow > 1) err('layout', 'the page is ' + dom.width + ' px wide at ' + width + ' px: horizontal scroll');
  dom.badText.forEach(t => err('text', '"' + t + '" is shown on the page'));
  if (dom.unlabeled.length) warn('a11y', dom.unlabeled.length + ' input(s) without a label: ' + dom.unlabeled.slice(0, 5).join(', '));
  if (dom.nameless.length) warn('a11y', dom.nameless.length + ' button(s)/link(s) without a name: ' + dom.nameless.slice(0, 5).join(', '));
  if (dom.noAlt.length) warn('a11y', dom.noAlt.length + ' image(s) without alt: ' + dom.noAlt.slice(0, 3).join(', '));
  if (dom.duplicateIds.length) warn('html', 'duplicate id(s): ' + dom.duplicateIds.slice(0, 5).join(', '));
  if (dom.brokenRefs && dom.brokenRefs.length) warn('html', dom.brokenRefs.length + ' reference(s) to ids not on the page: ' + dom.brokenRefs.slice(0, 5).join(', '));
  if (dom.untypedButtons && dom.untypedButtons.length) warn('html', dom.untypedButtons.length + ' button(s) in a form without type (they submit it): ' + dom.untypedButtons.slice(0, 5).join(', '));
  if (dom.positiveTabindex && dom.positiveTabindex.length) warn('a11y', 'tabindex above 0 changes the keyboard order: ' + dom.positiveTabindex.slice(0, 5).join(', '));
  return problems;
}

/** The report as text lines. */
export function formatReport(result, { verbose = false } = {}) {
  const lines = [];
  for (const l of result.loads) {
    const head = (l.problems.some(x => x.level === 'error') ? '✖' : l.problems.length ? '!' : '✔') + ' ' + l.page + ' — ' + l.role + ', ' + l.width + ' px ' + l.theme;
    if (!l.problems.length && !verbose) continue;
    lines.push(head);
    l.problems.forEach(x => lines.push('    ' + x.level + ' [' + x.kind + '] ' + x.message));
  }
  const clean = result.loads.filter(l => !l.problems.length).length;
  result.notes.forEach(n => lines.push('note: ' + n));
  lines.push(result.loads.length + ' page loads: ' + clean + ' clean; ' + result.errors + ' error(s), ' + result.warnings + ' warning(s).');
  return lines.join('\n');
}

/** Reads a project folder argument and makes sure it looks like an app project. */
export function projectDirOf(dir) {
  const abs = path.resolve(dir || '.');
  if (!fs.existsSync(path.join(abs, 'src', 'appsscript.json')) && !fs.existsSync(path.join(abs, 'appsscript.json'))) {
    throw new Error(abs + ' is not an Apps Script project (no src/appsscript.json).');
  }
  return abs;
}
