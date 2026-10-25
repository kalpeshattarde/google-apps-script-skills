// Local deployment emulator for Apps Script projects (CLI: tools/gas-local.mjs; recipe 33).
//
// Runs a clasp project's src/ on the kit's in-memory Google service fakes (tests/lib/gas-mocks.mjs)
// and answers HTTP the way an Apps Script deployment does, so web apps, google.script.run calls,
// webhooks, the Execution API and triggers can be exercised before a real deploy.
//
// Modelled on documented behaviour (research/sources.md); where Google documents nothing, the
// behaviour is labelled in comments as community-observed or as this emulator's choice:
//  - /dev runs the latest saved code and only for editors; /exec runs the deployment's version.
//  - Every execution starts with fresh globals; sheets, properties, cache and triggers persist.
//  - doGet/doPost get the documented event object; request headers are not available.
//  - ContentService output is served through a one-time URL (Google: script.googleusercontent.com).
//  - Parameters "c" and "sid" are reserved: HTTP 405 "Sorry, the file you have requested does not exist."
//  - Unknown deployment: "Sorry, the file you have requested does not exist."; an account the deployment refuses:
//    "Sorry, unable to open the file at this time." (research/sources.md: observed 2026-10-25 for an unknown id and for a
//    signed-out visitor, both HTTP 404; community reports for a signed-in account that has no access)
//  - "Execute as" and "Who has access" from appsscript.json decide who may open the app and what
//    Session.getActiveUser() returns (the kit's model of the Session reference: see gas-auth-security).
//  - scripts.run (Execution API): addressed by deployment id; devMode runs saved code, owner only;
//    replies { done, response: { result } } or { done, error: { code, message, details } }.
//  - 6-minute limit per execution (configurable), reported as "Exceeded maximum execution time";
//    30 seconds for simple triggers (Quotas page).
//  - The bound spreadsheet: opening it runs the simple onOpen(e) (menus via SpreadsheetApp.getUi()),
//    menu items, sidebars and dialogs (served at /__gas/container/…), alerts and toasts; a person's
//    cell edit runs the simple onEdit(e) and installable edit/change triggers (script writes don't —
//    documented); a Form response runs form-submit triggers. Event objects follow the Event objects
//    guide. Simple triggers can't use services that need authorization; getUi() outside the
//    spreadsheet throws (emulator wording for both).
//  - Time-driven triggers get the documented event object; the emulated clock can be advanced.
// It never contacts Google, sends email or calls the internet: UrlFetchApp gets replies from
// .gas-local/fetch-fixtures.json (or 200 "{}"), and mail goes to an outbox.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import crypto from 'node:crypto';
import { createGasEnvironment } from '../../tests/lib/gas-mocks.mjs';
import { createServices, pageDocument, clientShim, contentTypeOf, escapeHtml } from './gas-html.mjs';
import { dashboardHtml } from './gas-local-dashboard.mjs';

export const STATE_DIR = '.gas-local';
const CONSUMER_DOMAINS = new Set(['gmail.com', 'googlemail.com']);
const SKIP_DIRS = new Set(['node_modules', '.git', STATE_DIR]);
const MAX_VERSIONS = 200; // "Script versions: 200 per script" (quotas page; research/limitations.md)
const MAX_BODY = 10 * 1024 * 1024;
// The same host built-ins tests/lib/load-gs.mjs gives the fakes' VM contexts.
const BUILTINS = { Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Promise, Map, Set, isFinite, isNaN, parseInt, parseFloat };

const rand = (n = 12) => crypto.randomBytes(n).toString('hex');
const domainOf = (email) => String(email || '').split('@')[1] || '';
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
const messageOf = (err) => (err && err.message) || String(err);

// ------------------------------------------------------------ project files
/** The folder clasp pushes: .clasp.json rootDir, else src/, else the project folder itself. */
export function sourceDir(projectDir) {
  const p = path.resolve(projectDir);
  try {
    const clasp = JSON.parse(fs.readFileSync(path.join(p, '.clasp.json'), 'utf8'));
    if (clasp.rootDir && fs.existsSync(path.join(p, clasp.rootDir, 'appsscript.json'))) return path.join(p, clasp.rootDir);
  } catch { /* no .clasp.json */ }
  if (fs.existsSync(path.join(p, 'src', 'appsscript.json'))) return path.join(p, 'src');
  if (fs.existsSync(path.join(p, 'appsscript.json'))) return p;
  throw new Error('No appsscript.json in ' + p + ' or ' + path.join(p, 'src') + ' (expected a clasp project folder).');
}

/** Server files (.gs/.js, in name order), HTML files by Apps Script name ("sub/Name"), the manifest. */
export function readCode(dir, label) {
  const gs = [], html = {};
  const walk = (d, prefix) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (f.isDirectory()) { if (!SKIP_DIRS.has(f.name) && !f.name.startsWith('.')) walk(path.join(d, f.name), prefix + f.name + '/'); continue; }
      const ext = path.extname(f.name).toLowerCase();
      const name = prefix + f.name.slice(0, f.name.length - ext.length);
      if (ext === '.gs' || ext === '.js') gs.push({ name: prefix + f.name, code: fs.readFileSync(path.join(d, f.name), 'utf8') });
      else if (ext === '.html') html[name] = fs.readFileSync(path.join(d, f.name), 'utf8');
    }
  };
  walk(dir, '');
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, 'appsscript.json'), 'utf8')); }
  catch (e) { throw new Error('appsscript.json missing or invalid in ' + dir + ': ' + e.message); }
  const h = crypto.createHash('sha1');
  gs.forEach(f => h.update(f.name + '\0' + f.code + '\0'));
  Object.keys(html).sort().forEach(k => h.update(k + '\0' + html[k] + '\0'));
  h.update(JSON.stringify(manifest));
  return { label, dir, gs, html, manifest, fingerprint: h.digest('hex') };
}

function copyCode(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from, { withFileTypes: true })) {
    if (f.isDirectory()) { if (!SKIP_DIRS.has(f.name) && !f.name.startsWith('.')) copyCode(path.join(from, f.name), path.join(to, f.name)); continue; }
    if (/\.(gs|js|html)$/i.test(f.name) || f.name === 'appsscript.json') fs.copyFileSync(path.join(from, f.name), path.join(to, f.name));
  }
}

// ------------------------------------------------------------ the emulated project
export class LocalProject {
  /**
   * @param {string} projectDir clasp project folder (with src/appsscript.json, or appsscript.json)
   * @param {{owner?:string, editors?:string[], timeLimitMs?:number, badge?:boolean, persist?:boolean, fresh?:boolean}} opts
   */
  constructor(projectDir, opts = {}) {
    this.dir = path.resolve(projectDir);
    this.src = sourceDir(this.dir);
    this.owner = String(opts.owner || 'owner@example.com').toLowerCase();
    this.editors = (opts.editors || []).map(e => String(e).toLowerCase());
    this.timeLimitMs = opts.timeLimitMs || 6 * 60 * 1000;
    this.badge = opts.badge !== false;
    this.persist = opts.persist !== false;
    this.stateDir = path.join(this.dir, STATE_DIR);
    this.executions = [];
    this.seq = 0;
    this.echo = new Map();
    this.current = null; // the running execution — one at a time, like a single Node thread
    this.scripts = new Map();
    this.baseUrl = '';
    this.meta = this.loadMeta();

    const head = readCode(this.src, 'HEAD');
    const { globals, state } = createGasEnvironment({
      timeZone: head.manifest.timeZone || 'Etc/GMT',
      activeUser: () => (this.current ? this.current.activeEmail : this.owner),
      scriptId: this.meta.scriptId // ScriptApp.getScriptId(): the app pins its ids under it (Config.gs)
    });
    this.globals = globals;
    this.state = state;
    globals.Session.getEffectiveUser = () => ({ getEmail: () => (this.current ? this.current.effectiveEmail : this.owner) });
    const services = createServices({
      readHtml: (name) => (this.current && Object.prototype.hasOwnProperty.call(this.current.code.html, name) ? this.current.code.html[name] : null),
      runInContext: (source) => vm.runInContext(source, this.current.ctx, { timeout: this.timeLimitMs })
    });
    globals.HtmlService = services.HtmlService;
    globals.ContentService = services.ContentService;
    const capture = (level) => (...a) => {
      const line = a.map(x => (typeof x === 'string' ? x : safeJson(x))).join(' ');
      if (this.current) this.current.exec.logs.push({ level, line });
      state.logs.push([level, ...a]);
    };
    globals.console = { log: capture('log'), info: capture('info'), warn: capture('warn'), error: capture('error') };
    globals.Logger = { log: (...a) => { capture('Logger')(...a); return globals.Logger; } };
    state.fetchResponder = (url, params) => this.fixtureReply(url, params || {});
    const sendEmail = globals.MailApp.sendEmail;
    globals.MailApp.sendEmail = (...a) => {
      sendEmail(...a);
      const m = state.mail[state.mail.length - 1] || {};
      this.note('info', 'MailApp.sendEmail to ' + (m.to || '?') + ' — kept in the emulator outbox, not sent');
    };
    this.installContainer(globals, state);
    this.freshStart = !this.loadState(opts.fresh);
  }

  /**
   * The bound spreadsheet's editor UI: menus, sidebars, dialogs, alerts and toasts. Only executions
   * that run "in" the open spreadsheet get it (editor runs, menu items, simple and spreadsheet
   * triggers, pages opened from the spreadsheet); web apps, the Execution API and time-driven
   * triggers get the error Apps Script is commonly seen to throw (emulator wording).
   * Simple triggers cannot use services that need authorization (Simple triggers guide); here the
   * services below throw while one runs (the list and the message are the emulator's choice).
   */
  installContainer(globals, state) {
    this.menus = [];
    this.clockOffsetMs = 0;
    this.containerPages = new Map();
    const fx = () => (this.current && this.current.effects) || { alerts: [], toasts: [] };
    const ss = state.spreadsheet;
    if (!ss.getActiveSheet) ss.getActiveSheet = () => ss.getSheets()[0] || ss.insertSheet('Sheet1');
    if (!ss.getName) ss.getName = () => 'Emulated spreadsheet';
    if (!ss.getUrl) ss.getUrl = () => 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit';
    ss.toast = (msg, title) => { fx().toasts.push({ title: String(title || ''), message: String(msg) }); this.note('info', 'Spreadsheet toast: ' + msg); };
    const menu = (name) => {
      const m = { name: String(name), items: [] };
      const b = {
        addItem: (caption, fn) => { m.items.push({ caption: String(caption), fn: String(fn) }); return b; },
        addSeparator: () => { m.items.push({ separator: true }); return b; },
        addSubMenu: (sub) => { m.items.push({ caption: sub.__menu.name, items: sub.__menu.items }); return b; },
        addToUi: () => { const i = this.menus.findIndex(x => x.name === m.name); if (i >= 0) this.menus.splice(i, 1, m); else this.menus.push(m); },
        __menu: m
      };
      return b;
    };
    const BUTTON = { OK: 'OK', CANCEL: 'CANCEL', YES: 'YES', NO: 'NO', CLOSE: 'CLOSE' };
    const ui = {
      createMenu: menu, createAddonMenu: () => menu('Extensions'),
      showSidebar: (out) => { fx().sidebar = out; },
      showModalDialog: (out, title) => { fx().dialog = { out, title: String(title), modal: true }; },
      showModelessDialog: (out, title) => { fx().dialog = { out, title: String(title), modal: false }; },
      alert: (...a) => { fx().alerts.push(String(a.length > 1 && typeof a[1] === 'string' ? a[0] + ': ' + a[1] : a[0])); return BUTTON.OK; },
      prompt: (...a) => { fx().alerts.push(String(a[a.length > 1 && typeof a[1] === 'string' ? 1 : 0])); return { getResponseText: () => '', getSelectedButton: () => BUTTON.CANCEL }; },
      Button: BUTTON, ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL', YES_NO: 'YES_NO', YES_NO_CANCEL: 'YES_NO_CANCEL' }
    };
    if (!globals.SpreadsheetApp.getActive) globals.SpreadsheetApp.getActive = () => ss;
    if (!globals.SpreadsheetApp.getActiveSheet) globals.SpreadsheetApp.getActiveSheet = () => ss.getActiveSheet();
    globals.SpreadsheetApp.getUi = () => {
      if (!this.current || !this.current.container) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');
      return ui;
    };
    for (const name of ['MailApp', 'GmailApp', 'UrlFetchApp', 'CalendarApp', 'DriveApp', 'DocumentApp', 'FormApp', 'SlidesApp']) {
      if (!globals[name]) continue;
      const svc = globals[name];
      globals[name] = new Proxy(svc, { get: (t, k) => {
        if (this.current && this.current.simple) throw new Error('You do not have permission to call ' + name + '.' + String(k) + ' (a simple trigger cannot use services that need authorization; use an installable trigger).');
        return t[k];
      } });
    }
  }

  note(level, line) { if (this.current) this.current.exec.logs.push({ level, line }); }

  // -------------------------------------------------------- versions and deployments
  loadMeta() {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(this.stateDir, 'deployments.json'), 'utf8'));
      if (m && m.head && Array.isArray(m.versions) && Array.isArray(m.deployments)) return m;
    } catch { /* first run */ }
    return { scriptId: 'local-script-' + crypto.createHash('sha1').update(this.dir).digest('hex').slice(0, 16), head: 'local-head-' + rand(), versions: [], deployments: [] };
  }

  ensureStateDir() {
    fs.mkdirSync(this.stateDir, { recursive: true });
    const ignore = path.join(this.stateDir, '.gitignore');
    // Emulator data (sheets, Script Properties you typed) must never be committed.
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '# Local Apps Script emulator data — never commit it\n*\n');
  }

  saveMeta() { this.ensureStateDir(); fs.writeFileSync(path.join(this.stateDir, 'deployments.json'), JSON.stringify(this.meta, null, 2) + '\n'); }

  headCode() { return readCode(this.src, 'HEAD'); }
  versionCode(n) { return readCode(path.join(this.stateDir, 'versions', String(n)), 'v' + n); }

  /**
   * A new version of the saved code; then a new deployment, or — with deploymentId — the same
   * deployment moved to that version (its /exec URL stays the same, the kit's release rule).
   */
  deploy({ description = '', deploymentId } = {}) {
    const code = this.headCode();
    for (const f of code.gs) {
      try { new vm.Script(f.code, { filename: f.name }); } // the editor refuses to save code that doesn't parse
      catch (e) { throw new Error('Syntax error in ' + f.name + ': ' + e.message); }
    }
    if (this.meta.versions.length >= MAX_VERSIONS) throw new Error('This project has ' + MAX_VERSIONS + ' versions, the per-script limit: delete old versions first.');
    const dep = deploymentId ? this.meta.deployments.find(d => d.id === deploymentId) : null;
    if (deploymentId && !dep) throw new Error('No deployment ' + deploymentId + '. Deployments: ' + (this.meta.deployments.map(d => d.id).join(', ') || 'none'));
    const number = (this.meta.versions.length ? this.meta.versions[this.meta.versions.length - 1].number : 0) + 1;
    this.ensureStateDir();
    copyCode(this.src, path.join(this.stateDir, 'versions', String(number)));
    const now = new Date().toISOString();
    this.meta.versions.push({ number, description: String(description), created: now });
    let deployment = dep;
    if (dep) { dep.version = number; dep.updated = now; if (description) dep.description = String(description); }
    else { deployment = { id: 'local-' + rand(), version: number, description: String(description), created: now, updated: now }; this.meta.deployments.push(deployment); }
    this.saveMeta();
    return { version: number, deployment };
  }

  // -------------------------------------------------------- persisted data
  loadState(fresh) {
    if (fresh || !this.persist) return false;
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(this.stateDir, 'state.json'), 'utf8')); } catch { return false; }
    const st = this.state;
    for (const sh of s.sheets || []) {
      const sheet = st.spreadsheet.insertSheet(sh.name);
      (sh.rows || []).forEach((row, r) => (row || []).forEach((c, ci) => {
        const cell = sheet.cell_(r + 1, ci + 1);
        if (!c) return;
        cell.v = c.v && typeof c.v === 'object' && c.v.$date ? new Date(c.v.$date) : c.v;
        cell.f = c.f || '';
      }));
      sheet.frozen = sh.frozen || 0;
      if (Array.isArray(sh.formats)) sheet.formats = sh.formats;
      if (Array.isArray(sh.validations)) sheet.validations = sh.validations;
    }
    st.scriptProps = new Map(Object.entries(s.props || {}));
    st.cache = new Map(Object.entries(s.cache || {}));
    st.mail = s.mail || [];
    if (typeof s.mailQuota === 'number') st.mailQuota = s.mailQuota;
    st.nextTriggerId = s.nextTriggerId || 1;
    st.triggers = (s.triggers || []).map(t => this.triggerObject(t));
    return true;
  }

  triggerObject(t) {
    const spec = t.spec || {};
    return {
      id: t.id, spec, seenAt: t.seenAt, lastRun: t.lastRun, fired: t.fired,
      getUniqueId() { return this.id; },
      getHandlerFunction: () => spec.handler,
      getEventType: () => (spec.kind === 'clock' ? 'CLOCK' : String(spec.event || '').toUpperCase()),
      getTriggerSource: () => (spec.kind === 'clock' ? 'CLOCK' : 'SPREADSHEETS')
    };
  }

  saveState() {
    if (!this.persist) return;
    const st = this.state;
    const plain = (v) => { try { return JSON.parse(JSON.stringify(v)); } catch { return undefined; } };
    const sheets = [...st.spreadsheet.sheets.values()].map(s => ({
      name: s.name,
      rows: s.rows.map(row => (row || []).map(c => (c ? { v: isDate(c.v) ? { $date: c.v.toISOString() } : c.v, f: c.f || '' } : null))),
      frozen: s.frozen, formats: plain(s.formats), validations: plain(s.validations)
    }));
    const data = {
      saved: new Date().toISOString(), sheets,
      props: Object.fromEntries(st.scriptProps), cache: Object.fromEntries(st.cache),
      mail: st.mail.slice(-100).map(plain), mailQuota: st.mailQuota, nextTriggerId: st.nextTriggerId,
      triggers: st.triggers.map(t => ({ id: t.id, spec: plain(t.spec), seenAt: t.seenAt, lastRun: t.lastRun, fired: t.fired }))
    };
    this.ensureStateDir();
    fs.writeFileSync(path.join(this.stateDir, 'state.json'), JSON.stringify(data));
  }

  /** Clears sheets, properties, cache, triggers, mail and the log; keeps versions and deployments. */
  reset() {
    const st = this.state;
    st.spreadsheet.sheets.clear();
    st.scriptProps = new Map(); st.cache = new Map(); st.triggers = []; st.mail = []; st.fetchCalls = []; st.mailQuota = 100;
    this.executions = []; this.echo.clear();
    this.saveState();
  }

  // -------------------------------------------------------- running code
  /** Every execution starts from fresh globals, like Apps Script; data lives in the fakes' state. */
  freshContext(code) {
    let scripts = this.scripts.get(code.fingerprint);
    if (!scripts) {
      scripts = code.gs.map(f => new vm.Script(f.code, { filename: f.name }));
      this.scripts.set(code.fingerprint, scripts);
      if (this.scripts.size > 12) this.scripts.delete(this.scripts.keys().next().value);
    }
    const ctx = vm.createContext({ ...this.globals, ...BUILTINS });
    for (const s of scripts) s.runInContext(ctx, { timeout: this.limitMs() });
    return ctx;
  }

  /** 6 minutes per execution; 30 seconds for simple triggers (Quotas page). */
  limitMs() { return this.current && this.current.simple ? Math.min(30000, this.timeLimitMs) : this.timeLimitMs; }

  /**
   * @param {{kind, name, code, identity, url, call, container?:boolean, simple?:boolean}} x
   *   container: runs in the open spreadsheet (SpreadsheetApp.getUi() works); simple: a simple trigger.
   * What the run asked the spreadsheet UI to show (sidebar, dialog, alerts, toasts) is left in this.lastEffects.
   */
  execute({ kind, name, code, identity, url, call, container = false, simple = false }) {
    const exec = { id: ++this.seq, kind, function: name, user: identity.user || '(anonymous)', version: code.label, started: new Date().toISOString(), status: 'Running', durationMs: 0, logs: [] };
    const t0 = Date.now();
    this.lastEffects = { sidebar: null, dialog: null, alerts: [], toasts: [] };
    this.current = { exec, code, activeEmail: identity.activeEmail, effectiveEmail: identity.effectiveEmail, ctx: null, container, simple, effects: this.lastEffects };
    this.state.webAppUrl = url || '';
    try {
      const ctx = this.freshContext(code);
      this.current.ctx = ctx;
      const value = call(ctx);
      exec.status = 'Completed';
      return value;
    } catch (err) {
      const timedOut = err && err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT';
      exec.status = timedOut ? 'Timed out' : 'Failed';
      exec.error = timedOut ? 'Exceeded maximum execution time' : messageOf(err);
      if (timedOut) { const e = new Error('Exceeded maximum execution time'); e.name = 'ScriptTimeout'; e.timeout = true; throw e; }
      throw err;
    } finally {
      exec.durationMs = Date.now() - t0;
      this.current = null;
      this.state.lockHeld = false; // the execution ended; its lock goes with it
      const created = Date.now() + this.clockOffsetMs; // triggers count from when they were created (emulated clock)
      this.state.triggers.forEach(t => { if (!t.seenAt) t.seenAt = created; });
      this.executions.unshift(exec);
      if (this.executions.length > 300) this.executions.length = 300;
      try { this.saveState(); } catch (e) { exec.logs.push({ level: 'warn', line: 'Could not save emulator state: ' + e.message }); }
    }
  }

  /** Calls name(args…) — a global function — in the execution's context. */
  callFunction(ctx, name, args) {
    if (!/^[A-Za-z_$][\w$]*$/.test(String(name)) || typeof ctx[name] !== 'function') { const e = new Error('Script function not found: ' + name); e.name = 'ReferenceError'; throw e; }
    ctx.__gasLocalArgs = args;
    return vm.runInContext(name + '.apply(this, __gasLocalArgs)', ctx, { timeout: this.limitMs() });
  }

  /** What google.script.run or scripts.run hands back: JSON values only. */
  toClient(value) {
    const prohibited = (v, seen = new Set()) => {
      if (v === null || v === undefined) return '';
      if (typeof v === 'function') return 'a function';
      if (typeof v !== 'object') return '';
      if (isDate(v)) return 'a Date';
      if (seen.has(v)) return ''; seen.add(v);
      for (const k of Object.keys(v)) { const r = prohibited(v[k], seen); if (r) return r; }
      return '';
    };
    const bad = prohibited(value);
    if (bad) {
      // The kit's documented rule (gas-html-service): a Date in the result reaches the page as null.
      this.executions[0] && this.executions[0].logs.push({ level: 'warn', line: 'The return value contains ' + bad + ': the page receives null. Return ISO strings (toClientSafe_).' });
      return null;
    }
    return value === undefined ? null : JSON.parse(JSON.stringify(value));
  }

  /** Runs a function as the owner on the saved code — the editor's Run button. */
  runFunction(name, args = []) {
    const code = this.headCode();
    const value = this.execute({ kind: 'Editor run', name, code, identity: this.ownerIdentity(), url: this.latestExecUrl(), container: true, call: ctx => this.callFunction(ctx, name, args) });
    return this.toClient(value);
  }

  ownerIdentity() { return { user: this.owner, activeEmail: this.owner, effectiveEmail: this.owner }; }

  /** First start with no saved data: run setupDatabase() once as the owner, if the project has it. */
  firstRun() {
    if (!this.freshStart) return null;
    this.freshStart = false;
    const code = this.headCode();
    if (!code.gs.some(f => /\bfunction\s+setupDatabase\s*\(/.test(f.code))) return null;
    return this.runFunction('setupDatabase');
  }

  // -------------------------------------------------------- identity and access
  /** Who runs the web app and what Session.getActiveUser() shows (see the module header). */
  webIdentity(manifest, user) {
    const app = manifest.webapp || {};
    if (app.executeAs === 'USER_ACCESSING') return { user, activeEmail: user, effectiveEmail: user };
    const d = domainOf(this.owner);
    const visible = user && (user === this.owner || (d && !CONSUMER_DOMAINS.has(d) && domainOf(user) === d));
    return { user, activeEmail: visible ? user : '', effectiveEmail: this.owner };
  }

  webAccess(manifest, mode, user) {
    const app = manifest.webapp;
    if (!app) return { ok: false, reason: 'not-web-app' };
    if (mode === 'dev') return !user ? { ok: false, reason: 'sign-in' } : (user === this.owner || this.editors.includes(user)) ? { ok: true } : { ok: false, reason: 'denied' };
    if (app.executeAs === 'USER_ACCESSING' && !user) return { ok: false, reason: 'sign-in' }; // each visitor authorizes as themselves
    switch (app.access || 'MYSELF') {
      case 'ANYONE_ANONYMOUS': return { ok: true };
      case 'ANYONE': return user ? { ok: true } : { ok: false, reason: 'sign-in' };
      case 'DOMAIN': return !user ? { ok: false, reason: 'sign-in' } : domainOf(user) === domainOf(this.owner) ? { ok: true } : { ok: false, reason: 'denied' };
      default: return !user ? { ok: false, reason: 'sign-in' } : user === this.owner ? { ok: true } : { ok: false, reason: 'denied' };
    }
  }

  apiAccess(manifest, user) {
    const api = manifest.executionApi;
    if (!api) return { ok: false, reason: 'not-api' };
    if (!user) return { ok: false, reason: 'sign-in' };
    switch (api.access || 'MYSELF') {
      case 'ANYONE': case 'ANYONE_ANONYMOUS': return { ok: true }; // the API always needs an OAuth token, so a caller is known
      case 'DOMAIN': return domainOf(user) === domainOf(this.owner) ? { ok: true } : { ok: false, reason: 'denied' };
      default: return user === this.owner ? { ok: true } : { ok: false, reason: 'denied' };
    }
  }

  // -------------------------------------------------------- outgoing calls
  fixtureReply(url, params) {
    let list = [];
    try { list = JSON.parse(fs.readFileSync(path.join(this.stateDir, 'fetch-fixtures.json'), 'utf8')); } catch { /* none */ }
    const method = String(params.method || 'get').toUpperCase();
    let reply = { status: 200, body: '{}' };
    for (const f of Array.isArray(list) ? list : []) {
      const m = String(f.match || '');
      const hit = m.startsWith('^') ? new RegExp(m).test(url) : url.startsWith(m);
      if (hit && (!f.method || String(f.method).toUpperCase() === method)) { reply = { status: f.status || 200, body: f.body === undefined ? '' : f.body, headers: f.headers || {} }; break; }
    }
    this.note('info', 'UrlFetchApp ' + method + ' ' + url + ' → ' + reply.status + ' (not sent: emulator reply)');
    return reply;
  }

  // -------------------------------------------------------- triggers
  listTriggers() {
    const now = Date.now() + this.clockOffsetMs;
    return this.state.triggers.map(t => {
      if (!t.seenAt) t.seenAt = now;
      const s = t.spec || {};
      const schedule = s.kind !== 'clock' ? (s.event || s.kind || '') :
        s.after !== undefined ? 'once, after ' + s.after + ' ms' :
        s.everyMinutes ? 'every ' + s.everyMinutes + ' min' : s.everyHours ? 'every ' + s.everyHours + ' h' :
        s.atHour !== undefined ? 'daily at ' + s.atHour + ':00' : s.everyDays ? 'every ' + s.everyDays + ' days' : 'clock';
      return { id: t.id, handler: s.handler, kind: s.kind, schedule, lastRun: t.lastRun || null, fired: !!t.fired };
    });
  }

  /**
   * Installable triggers run as the account that created them (the owner here) on the saved code.
   * The event object: time-driven fields from the Event objects guide for clock triggers; for
   * spreadsheet triggers the caller passes the event (editCell, submitForm, openSpreadsheet).
   */
  runTrigger(id, event, at = Date.now() + this.clockOffsetMs) {
    const t = this.state.triggers.find(x => x.id === id);
    if (!t) throw new Error('No trigger ' + id);
    const handler = t.spec && t.spec.handler;
    const ev = event || (t.spec && t.spec.kind === 'clock' ? clockEvent(at, t.id) : { authMode: 'FULL', triggerUid: t.id, source: this.state.spreadsheet, user: userObject(this.owner) });
    t.lastRun = new Date(at).toISOString();
    if (t.spec && t.spec.after !== undefined) t.fired = true;
    const container = !!(t.spec && t.spec.kind === 'spreadsheet'); // a time-driven run has no spreadsheet UI
    const value = this.execute({ kind: 'Trigger', name: handler, code: this.headCode(), identity: this.ownerIdentity(), url: this.latestExecUrl(), container, call: ctx => this.callFunction(ctx, handler, [ev]) });
    return this.toClient(value);
  }

  /** Moves the emulated clock forward and fires the time-driven triggers that are then due. */
  advanceClock(minutes) {
    this.clockOffsetMs += Math.max(0, Number(minutes) || 0) * 60000;
    return this.tick();
  }

  // -------------------------------------------------------- the open spreadsheet (bound script)
  hasFunction(code, name) { return code.gs.some(f => new RegExp('\\bfunction\\s+' + name + '\\s*\\(').test(f.code)); }

  /** One execution "in" the spreadsheet; never throws — failures are in the result (and the log). */
  inSpreadsheet({ kind, name, args = [], user, simple = false }) {
    const who = user || this.owner;
    let value, error = null;
    try {
      value = this.execute({ kind, name, code: this.headCode(), identity: { user: who, activeEmail: who, effectiveEmail: who }, url: this.latestExecUrl(), container: true, simple, call: ctx => this.callFunction(ctx, name, args) });
    } catch (err) { error = err.timeout ? 'Exceeded maximum execution time' : messageOf(err); }
    return { kind, function: name, status: this.executions[0].status, error, value: error ? null : this.toClient(value), effects: this.effectsOut(this.lastEffects, who) };
  }

  sheetTriggers(event) { return this.state.triggers.filter(t => t.spec && t.spec.kind === 'spreadsheet' && t.spec.event === event); }

  runSheetTrigger(t, event) {
    let error = null;
    try { this.runTrigger(t.id, event); } catch (err) { error = messageOf(err); }
    return { kind: 'Trigger', function: t.spec.handler, status: this.executions[0].status, error, value: null, effects: this.effectsOut(this.lastEffects, this.owner) };
  }

  /** Opening the spreadsheet: the simple onOpen(e) (which builds the menus), then installable open triggers. */
  openSpreadsheet(user) {
    const who = user || this.owner;
    this.menus.length = 0;
    const ss = this.state.spreadsheet;
    const out = [];
    if (this.hasFunction(this.headCode(), 'onOpen')) out.push(this.inSpreadsheet({ kind: 'Simple trigger', name: 'onOpen', args: [{ authMode: 'LIMITED', source: ss, user: userObject(who) }], user: who, simple: true }));
    this.sheetTriggers('onOpen').forEach(t => out.push(this.runSheetTrigger(t, { authMode: 'FULL', source: ss, triggerUid: t.id, user: userObject(who) })));
    return out;
  }

  /** A menu item someone clicked. */
  menuItem(fn, user) { return this.inSpreadsheet({ kind: 'Menu item', name: String(fn), user }); }

  /**
   * A person typing into one cell: the simple onEdit(e), then installable edit and change triggers.
   * Script writes never come through here (documented: they don't fire onEdit).
   */
  editCell(sheetName, row, col, value, user) {
    const who = user || this.owner;
    const ss = this.state.spreadsheet;
    const sheet = ss.getSheetByName(String(sheetName));
    if (!sheet) throw new Error('No sheet named ' + sheetName);
    const range = sheet.getRange(Number(row), Number(col));
    const oldValue = range.getValue();
    range.setValue(value);
    const ev = (uid) => {
      const e = { authMode: uid ? 'FULL' : 'LIMITED', range, source: ss, user: userObject(who), value: range.getValue() };
      if (oldValue !== '' && oldValue !== null && oldValue !== undefined) e.oldValue = oldValue;
      if (uid) e.triggerUid = uid;
      return e;
    };
    const out = [];
    if (this.hasFunction(this.headCode(), 'onEdit')) out.push(this.inSpreadsheet({ kind: 'Simple trigger', name: 'onEdit', args: [ev()], user: who, simple: true }));
    this.sheetTriggers('onEdit').forEach(t => out.push(this.runSheetTrigger(t, ev(t.id))));
    this.sheetTriggers('onChange').forEach(t => out.push(this.runSheetTrigger(t, { authMode: 'FULL', changeType: 'EDIT', source: ss, triggerUid: t.id, user: userObject(who) })));
    this.saveState();
    return out;
  }

  /** A Google Form response arriving in the linked sheet: appends the row, then the form-submit triggers. */
  submitForm(answers, sheetName = 'Form Responses 1') {
    const ss = this.state.spreadsheet;
    const sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
    const names = Object.keys(answers || {}).filter(k => k !== 'Timestamp');
    if (!sheet.getLastRow()) sheet.appendRow(['Timestamp', ...names]);
    const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    names.filter(n => !header.includes(n)).forEach(n => { header.push(n); sheet.getRange(1, header.length).setValue(n); });
    const stamp = this.globals.Utilities.formatDate(new Date(Date.now() + this.clockOffsetMs), this.headCode().manifest.timeZone || 'Etc/GMT', 'M/d/yyyy HH:mm:ss');
    const values = header.map(h => (h === 'Timestamp' ? stamp : answers[h] === undefined ? '' : String(answers[h])));
    sheet.appendRow(values);
    const range = sheet.getRange(sheet.getLastRow(), 1, 1, values.length);
    const namedValues = Object.fromEntries(header.map((h, i) => [h, [values[i]]]));
    const out = this.sheetTriggers('onFormSubmit').map(t => this.runSheetTrigger(t, { authMode: 'FULL', namedValues, range, source: ss, triggerUid: t.id, values }));
    this.saveState();
    return out;
  }

  /** Sidebars and dialogs a run opened become pages served at /__gas/container/<token>. */
  effectsOut(fx, user) {
    if (!fx) return null;
    const page = (out, kind) => {
      const token = rand(16);
      this.containerPages.set(token, { out, kind, user });
      if (this.containerPages.size > 100) this.containerPages.delete(this.containerPages.keys().next().value);
      return '/__gas/container/' + token;
    };
    return {
      alerts: fx.alerts, toasts: fx.toasts,
      sidebar: fx.sidebar ? { url: page(fx.sidebar, 'sidebar'), title: fx.sidebar.getTitle() } : null,
      dialog: fx.dialog ? { url: page(fx.dialog.out, 'dialog'), title: fx.dialog.title, modal: fx.dialog.modal, width: fx.dialog.out.getWidth() || 600, height: fx.dialog.out.getHeight() || 400 } : null
    };
  }

  /** Clock: fires time-driven triggers that are due (call it every few seconds while serving). */
  tick(now = Date.now() + this.clockOffsetMs) {
    const fired = [];
    for (const t of this.state.triggers.slice()) {
      const s = t.spec || {};
      if (s.kind !== 'clock') continue;
      if (!t.seenAt) t.seenAt = now;
      const last = t.lastRun ? Date.parse(t.lastRun) : t.seenAt;
      let due = false;
      if (s.after !== undefined) due = !t.fired && now - t.seenAt >= s.after;
      else if (s.everyMinutes) due = now - last >= s.everyMinutes * 60000;
      else if (s.everyHours) due = now - last >= s.everyHours * 3600000;
      else if (s.atHour !== undefined) due = new Date(now).getHours() === s.atHour && (!t.lastRun || new Date(t.lastRun).toDateString() !== new Date(now).toDateString());
      if (!due) continue;
      try { this.runTrigger(t.id, null, now); } catch { /* recorded in the execution log */ }
      fired.push(t.id);
    }
    return fired;
  }

  latestExecUrl() {
    const d = this.meta.deployments[this.meta.deployments.length - 1];
    return d && this.baseUrl ? this.baseUrl + '/macros/s/' + d.id + '/exec' : '';
  }

  // -------------------------------------------------------- HTTP
  /**
   * The Google account behind a request: header X-Gas-Local-User (scripts, tests), else the cookie
   * the dashboard sets in your browser. Neither → anonymous, like a webhook provider or curl.
   */
  userFrom(req) {
    const header = req.headers['x-gas-local-user'];
    const cookie = /(?:^|;\s*)gaslocal_user=([^;]*)/.exec(req.headers.cookie || '');
    const raw = header !== undefined ? String(header) : cookie ? decodeURIComponent(cookie[1]) : '';
    const v = raw.trim().toLowerCase();
    return v === '' || v === 'anonymous' ? '' : v;
  }

  async handle(req, res) {
    const url = new URL(req.url, 'http://' + (req.headers.host || '127.0.0.1'));
    if (!this.baseUrl) this.baseUrl = url.origin;
    const p = url.pathname;
    try {
      if (p === '/') return redirect(res, '/__gas/');
      if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
      if (p === '/__gas/' || p === '/__gas') {
        // Your browser starts signed in as the owner (you, the developer); scripts and curl stay anonymous.
        const first = /(?:^|;\s*)gaslocal_user=/.test(req.headers.cookie || '') ? {} : { 'Set-Cookie': 'gaslocal_user=' + encodeURIComponent(this.owner) + '; Path=/; SameSite=Lax' };
        return send(res, 200, 'text/html; charset=utf-8', dashboardHtml(), first);
      }
      if (p === '/__gas/signin') {
        const cont = url.searchParams.get('continue') || '';
        return send(res, 200, 'text/html; charset=utf-8', signInPage(/^\/(?![/\\])/.test(cont) ? cont : '/__gas/', this.owner)); // local paths only
      }
      if (p.startsWith('/__gas/api/')) return await this.dashboardApi(req, res, url);
      if (p === '/__gas/run' && req.method === 'POST') return this.pageCall(req, res, await readBody(req));
      if (p.startsWith('/__gas/container/')) return this.containerPage(res, p.slice('/__gas/container/'.length));
      if (p === '/macros/echo') return this.echoReply(req, res, url);
      let m = /^\/macros\/s\/([\w-]+)\/(exec|dev)(\/.*)?$/.exec(p);
      if (m) return this.webApp(req, res, url, m[1], m[2], m[3] ? m[3].slice(1) : '', req.method === 'POST' ? await readBody(req) : Buffer.alloc(0));
      m = /^\/v1\/scripts\/([\w-]+):run$/.exec(p);
      if (m && req.method === 'POST') return this.executionApi(req, res, m[1], await readBody(req));
      return send(res, 404, 'text/html; charset=utf-8', googlePage('Not found', 'Sorry, the file you have requested does not exist.'));
    } catch (err) {
      return send(res, err.status || 500, 'text/plain; charset=utf-8', 'Emulator error: ' + messageOf(err));
    }
  }

  codeForTarget(id, mode) {
    if (mode === 'dev') return id === this.meta.head ? this.headCode() : null;
    const dep = this.meta.deployments.find(d => d.id === id);
    return dep ? this.versionCode(dep.version) : null;
  }

  webApp(req, res, url, id, mode, pathInfo, body) {
    if (!['GET', 'POST'].includes(req.method)) return send(res, 405, 'text/plain', 'Method not allowed');
    const code = this.codeForTarget(id, mode);
    if (!code) return send(res, 404, 'text/html; charset=utf-8', googlePage('Not found', 'Sorry, the file you have requested does not exist. (No such deployment in this emulator.)'));
    // Documented: "c" and "sid" are reserved; using them can give HTTP 405 with this message.
    if (url.searchParams.has('c') || url.searchParams.has('sid')) return send(res, 405, 'text/html; charset=utf-8', googlePage('Error', 'Sorry, the file you have requested does not exist.'));
    const user = this.userFrom(req);
    const access = this.webAccess(code.manifest, mode, user);
    if (!access.ok) return this.refuse(res, access.reason, url);
    const fn = req.method === 'POST' ? 'doPost' : 'doGet';
    const e = webEvent(url, req.method, body, req.headers['content-type'], pathInfo);
    const selfUrl = url.origin + '/macros/s/' + id + '/' + mode;
    let out;
    try {
      out = this.execute({ kind: 'Web app ' + req.method + ' /' + mode, name: fn, code, identity: this.webIdentity(code.manifest, user), url: selfUrl, call: ctx => this.callFunction(ctx, fn, [e]) });
    } catch (err) {
      // Community-observed: an uncaught error comes back as Google's error page with HTTP 200.
      return send(res, 200, 'text/html; charset=utf-8', googlePage('Error', (err.timeout ? 'Exceeded maximum execution time' : (err.name || 'Error') + ': ' + messageOf(err))));
    }
    if (out && out.kind === 'text') {
      const key = rand(16);
      this.echo.set(key, { content: out.content, mime: out.mime, name: out.downloadName });
      if (this.echo.size > 500) this.echo.delete(this.echo.keys().next().value);
      return redirect(res, '/macros/echo?user_content_key=' + key + '&lib=' + this.meta.scriptId);
    }
    if (out && out.kind === 'html') {
      const { html, warnings } = pageDocument(out, { shim: clientShim({ runUrl: '/__gas/run', deployment: id, mode }), badge: this.badge });
      if (this.executions[0]) warnings.forEach(w => this.executions[0].logs.push({ level: 'warn', line: w }));
      const headers = out.xfo === 'ALLOWALL' ? {} : { 'X-Frame-Options': 'SAMEORIGIN' };
      return send(res, 200, 'text/html; charset=utf-8', html, headers);
    }
    return send(res, 200, 'text/html; charset=utf-8', googlePage('Done', 'The script completed but did not return anything.'));
  }

  echoReply(req, res, url) {
    // Community-observed: a client that re-sends its POST to this URL (instead of a GET) gets 405.
    if (req.method !== 'GET') return send(res, 405, 'text/html; charset=utf-8', googlePage('Error', 'Sorry, the file you have requested does not exist.'));
    const key = url.searchParams.get('user_content_key') || '';
    const item = this.echo.get(key);
    if (!item) return send(res, 404, 'text/html; charset=utf-8', googlePage('Error', 'Sorry, the file you have requested does not exist. (One-time URL already used or unknown.)'));
    this.echo.delete(key); // one-time URL
    const headers = item.name ? { 'Content-Disposition': 'attachment; filename="' + item.name.replace(/["\r\n]/g, '') + '"' } : {};
    return send(res, 200, contentTypeOf(item.mime), item.content, headers);
  }

  refuse(res, reason, url) {
    if (reason === 'sign-in') return redirect(res, '/__gas/signin?continue=' + encodeURIComponent(url.pathname + url.search));
    if (reason === 'not-web-app') return send(res, 404, 'text/html; charset=utf-8', googlePage('Not a web app', 'appsscript.json has no "webapp" section, so this deployment is not a web app.'));
    // Google's wording (see the header). Google's status for a refused signed-in account is not known; 403 keeps it apart from an unknown id.
    return send(res, 403, 'text/html; charset=utf-8', googlePage('Unable to open', 'Sorry, unable to open the file at this time. (Emulator: the signed-in account may not open this web app — its "Who has access" setting, or /dev without edit access. Switch account on the emulator dashboard.)'));
  }

  /** A sidebar or dialog a spreadsheet run opened (shown by the dashboard in an iframe). */
  containerPage(res, token) {
    const page = this.containerPages.get(token);
    if (!page) return send(res, 404, 'text/html; charset=utf-8', googlePage('Closed', 'This sidebar or dialog is no longer open. Open it again from the dashboard.'));
    const { html } = pageDocument(page.out, { shim: clientShim({ runUrl: '/__gas/run', deployment: token, mode: 'container' }), badge: this.badge });
    return send(res, 200, 'text/html; charset=utf-8', html, { 'X-Frame-Options': 'SAMEORIGIN' });
  }

  /** google.script.run from a page opened in the spreadsheet: saved code, the person using the sheet. */
  containerCall(res, msg, fail) {
    const page = this.containerPages.get(String(msg.deployment || ''));
    if (!page) return fail('This sidebar or dialog is no longer open.');
    const fn = String(msg.fn || '');
    if (!/^[A-Za-z_$][\w$]*$/.test(fn)) return fail('Invalid function name.');
    if (fn.endsWith('_')) return fail('Script function not found: ' + fn + ' (private functions, ending in "_", cannot be called from pages)', 'ReferenceError');
    const r = this.inSpreadsheet({ kind: 'google.script.run (' + page.kind + ')', name: fn, args: decodeArgs(Array.isArray(msg.args) ? msg.args : []), user: page.user });
    return r.error ? json(res, 200, { ok: false, error: { name: 'Error', message: r.error }, effects: r.effects }) : json(res, 200, { ok: true, value: r.value, effects: r.effects });
  }

  /** google.script.run from a served page. */
  pageCall(req, res, body) {
    let msg;
    try { msg = JSON.parse(body.toString('utf8') || '{}'); } catch { return json(res, 400, { ok: false, error: { name: 'Error', message: 'Invalid request body' } }); }
    const fail = (message, name = 'Error') => json(res, 200, { ok: false, error: { name, message } });
    if (msg.mode === 'container') return this.containerCall(res, msg, fail);
    const mode = msg.mode === 'dev' ? 'dev' : 'exec';
    const code = this.codeForTarget(String(msg.deployment || ''), mode);
    if (!code) return fail('This deployment no longer exists.');
    const user = this.userFrom(req);
    const access = this.webAccess(code.manifest, mode, user);
    if (!access.ok) return fail(access.reason === 'sign-in' ? 'Authorization is required to perform that action.' : 'You do not have access to this web app.');
    const fn = String(msg.fn || '');
    if (!/^[A-Za-z_$][\w$]*$/.test(fn)) return fail('Invalid function name.');
    // Documented: functions whose names end in "_" are private — pages can't call them.
    if (fn.endsWith('_')) return fail('Script function not found: ' + fn + ' (private functions, ending in "_", cannot be called from pages)', 'ReferenceError');
    const args = decodeArgs(Array.isArray(msg.args) ? msg.args : []);
    try {
      const value = this.execute({ kind: 'google.script.run /' + mode, name: fn, code, identity: this.webIdentity(code.manifest, user), url: (this.baseUrl || '') + '/macros/s/' + msg.deployment + '/' + mode, call: ctx => this.callFunction(ctx, fn, args) });
      return json(res, 200, { ok: true, value: this.toClient(value) });
    } catch (err) {
      return fail(err.timeout ? 'Exceeded maximum execution time' : messageOf(err), err.name || 'Error');
    }
  }

  /** scripts.run — POST /v1/scripts/{deploymentId}:run with { function, parameters, devMode }. */
  executionApi(req, res, id, body) {
    const apiError = (status, code, message) => json(res, status, { error: { code, message, status: { 401: 'UNAUTHENTICATED', 403: 'PERMISSION_DENIED', 404: 'NOT_FOUND', 400: 'INVALID_ARGUMENT' }[code] || 'UNKNOWN' } });
    const dep = this.meta.deployments.find(d => d.id === id);
    if (!dep) return apiError(404, 404, 'Requested entity was not found.');
    let msg;
    try { msg = JSON.parse(body.toString('utf8') || '{}'); } catch { return apiError(400, 400, 'Invalid JSON payload received.'); }
    const user = this.userFrom(req);
    if (!user) return apiError(401, 401, 'Request is missing required authentication credential.');
    const devMode = msg.devMode === true;
    if (devMode && user !== this.owner) return apiError(403, 403, 'Only the owner of the script can run it in development mode.');
    const code = devMode ? this.headCode() : this.versionCode(dep.version);
    const access = this.apiAccess(code.manifest, user);
    if (!access.ok) return access.reason === 'not-api'
      ? apiError(404, 404, 'Requested entity was not found. (appsscript.json has no "executionApi" section, so this deployment is not an API executable.)')
      : apiError(403, 403, 'The caller does not have permission');
    const fn = String(msg.function || '');
    if (!/^[A-Za-z_$][\w$]*$/.test(fn)) return apiError(400, 400, 'Invalid function name.');
    const params = Array.isArray(msg.parameters) ? msg.parameters : [];
    try {
      const value = this.execute({ kind: 'Execution API' + (devMode ? ' (devMode)' : ''), name: fn, code, identity: { user, activeEmail: user, effectiveEmail: user }, url: this.latestExecUrl(), call: ctx => this.callFunction(ctx, fn, params) });
      return json(res, 200, { done: true, response: { '@type': 'type.googleapis.com/google.apps.script.v1.ExecutionResponse', result: this.toClient(value) } });
    } catch (err) {
      return json(res, 200, { done: true, error: {
        code: err.timeout ? 10 : 3,
        message: err.timeout ? 'ScriptTimeout' : 'ScriptError',
        details: [{ '@type': 'type.googleapis.com/google.apps.script.v1.ExecutionError', errorMessage: err.timeout ? 'Exceeded maximum execution time' : messageOf(err), errorType: err.name || 'ScriptError', scriptStackTraceElements: stackOf(err, code) }]
      } });
    }
  }

  // -------------------------------------------------------- dashboard JSON API
  async dashboardApi(req, res, url) {
    const p = url.pathname.slice('/__gas/api/'.length);
    const body = req.method === 'POST' ? await readBody(req) : null;
    const input = body && body.length ? JSON.parse(body.toString('utf8')) : {};
    const ok = (data) => json(res, 200, { ok: true, data });
    const bad = (message) => json(res, 400, { ok: false, error: message });
    try {
      if (p === 'state' && req.method === 'GET') return ok(this.snapshot(this.userFrom(req)));
      if (p === 'sheet' && req.method === 'GET') {
        const sheet = this.state.spreadsheet.getSheetByName(url.searchParams.get('name') || '');
        if (!sheet) return bad('No such sheet');
        const rows = sheet.rows.slice(0, 101).map(r => (r || []).map(c => (c ? (isDate(c.v) ? c.v.toISOString() : c.v) : '')));
        return ok({ name: sheet.name, rows, total: sheet.getLastRow() });
      }
      if (req.method !== 'POST') return bad('Use POST');
      if (p === 'identity') {
        const user = String(input.user || '').trim();
        res.setHeader('Set-Cookie', 'gaslocal_user=' + encodeURIComponent(user || 'anonymous') + '; Path=/; SameSite=Lax');
        return ok({ user: user || '(anonymous)' });
      }
      if (p === 'run-function') return ok({ result: this.runFunction(String(input.function || ''), Array.isArray(input.args) ? input.args : []) });
      if (p === 'trigger') return ok({ result: this.runTrigger(String(input.id || '')) });
      if (p === 'tick') return ok({ fired: this.tick() });
      if (p === 'advance') return ok({ fired: this.advanceClock(input.minutes), clock: new Date(Date.now() + this.clockOffsetMs).toISOString() });
      if (p === 'open') return ok({ results: this.openSpreadsheet(this.userFrom(req)), menus: this.menus });
      if (p === 'menu') return ok({ results: [this.menuItem(input.function, this.userFrom(req))] });
      if (p === 'edit') return ok({ results: this.editCell(input.sheet, input.row, input.col, cellValue(input.value), this.userFrom(req)) });
      if (p === 'form') return ok({ results: this.submitForm(input.answers || {}, input.sheet || undefined) });
      if (p === 'deploy') return ok(this.deploy({ description: input.description || '', deploymentId: input.deploymentId || undefined }));
      if (p === 'property') {
        const key = String(input.key || '').trim();
        if (!/^[A-Za-z_][\w.-]*$/.test(key)) return bad('Property names are letters, digits, _ . -');
        if (input.value === null || input.value === undefined || input.value === '') this.state.scriptProps.delete(key); else this.state.scriptProps.set(key, String(input.value));
        this.saveState();
        return ok({ key, set: this.state.scriptProps.has(key) }); // values are write-only, like the kit's settings screen
      }
      if (p === 'reset') { this.reset(); return ok({ reset: true }); }
      return bad('Unknown action');
    } catch (err) {
      return json(res, 200, { ok: false, error: messageOf(err) });
    }
  }

  snapshot(user) {
    const st = this.state;
    return {
      project: this.dir, src: this.src, owner: this.owner, editors: this.editors, user: user || '(anonymous)', timeLimitMs: this.timeLimitMs,
      scriptId: this.meta.scriptId,
      head: { id: this.meta.head, url: '/macros/s/' + this.meta.head + '/dev' },
      deployments: this.meta.deployments.map(d => ({ ...d, url: '/macros/s/' + d.id + '/exec', api: '/v1/scripts/' + d.id + ':run' })),
      versions: this.meta.versions,
      manifest: (() => { try { const m = this.headCode().manifest; return { webapp: m.webapp || null, executionApi: m.executionApi || null, timeZone: m.timeZone || '' }; } catch (e) { return { error: e.message }; } })(),
      triggers: this.listTriggers(),
      menus: this.menus,
      clock: new Date(Date.now() + this.clockOffsetMs).toISOString(),
      executions: this.executions.slice(0, 100),
      sheets: [...st.spreadsheet.sheets.values()].map(s => ({ name: s.name, rows: Math.max(0, s.getLastRow() - 1) })),
      properties: [...st.scriptProps.keys()].sort(),
      mail: st.mail.slice(-50).reverse().map(m => ({ to: m.to || '', subject: m.subject || '', name: m.name || '' })),
      fetches: st.fetchCalls.slice(-50).reverse().map(f => ({ url: f.url, method: String((f.params && f.params.method) || 'get').toUpperCase() })),
      mailQuotaLeft: st.mailQuota
    };
  }
}

// ------------------------------------------------------------ helpers
function safeJson(v) { try { return JSON.stringify(v); } catch { return String(v); } }

/** What typing into a Sheets cell stores: numbers and TRUE/FALSE become values, the rest stays text. */
function cellValue(v) {
  const s = String(v === undefined || v === null ? '' : v);
  if (/^-?\d+(\.\d+)?$/.test(s.trim())) return Number(s);
  if (/^(TRUE|FALSE)$/i.test(s.trim())) return /^TRUE$/i.test(s.trim());
  return s;
}

/** e.user in trigger events is a User object. */
function userObject(email) { return { getEmail: () => email || '', getNickname: () => String(email || '').split('@')[0], toString: () => email || '' }; }

/** The time-driven trigger event object (Event objects guide): UTC fields; day-of-week 1 = Monday … 7 = Sunday. */
export function clockEvent(at, triggerUid) {
  const d = new Date(at);
  const dow = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  const thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - dow)); // ISO week
  const week = Math.ceil(((thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return { authMode: 'FULL', 'day-of-month': d.getUTCDate(), 'day-of-week': dow, hour: d.getUTCHours(), minute: d.getUTCMinutes(), month: d.getUTCMonth() + 1,
    second: d.getUTCSeconds(), timezone: 'UTC', triggerUid, 'week-of-year': week, year: d.getUTCFullYear() };
}

/** File inputs from a form arrive as { __blob: { name, type, b64 } } and become Blobs (signed Byte[] like Apps Script). */
function decodeArgs(v) {
  if (Array.isArray(v)) return v.map(decodeArgs);
  if (v && typeof v === 'object') {
    if (v.__blob) {
      const data = Buffer.from(String(v.__blob.b64 || ''), 'base64');
      const b = {
        data, type: String(v.__blob.type || 'application/octet-stream'), name: v.__blob.name ? String(v.__blob.name) : null,
        getBytes: () => Array.from(b.data).map(x => (x > 127 ? x - 256 : x)), getDataAsString: () => b.data.toString('utf8'),
        getContentType: () => b.type, setContentType(t) { b.type = String(t); return b; }, getName: () => b.name, setName(n) { b.name = String(n); return b; },
        copyBlob: () => decodeArgs({ __blob: { name: b.name, type: b.type, b64: b.data.toString('base64') } }), getBlob: () => b
      };
      return b;
    }
    const o = {};
    for (const k of Object.keys(v)) o[k] = decodeArgs(v[k]);
    return o;
  }
  return v;
}

/** The documented doGet/doPost event object (guides/web). */
export function webEvent(url, method, body, contentType, pathInfo) {
  const params = new URLSearchParams(url.search);
  const type = String(contentType || '').split(';')[0].trim();
  // Form posts: their fields join e.parameter (widely used; not spelled out on the web apps page).
  if (method === 'POST' && type === 'application/x-www-form-urlencoded') new URLSearchParams(body.toString('utf8')).forEach((v, k) => params.append(k, v));
  const parameter = {}, parameters = {};
  params.forEach((v, k) => { if (!(k in parameter)) parameter[k] = v; (parameters[k] = parameters[k] || []).push(v); });
  const e = { queryString: url.search ? url.search.slice(1) : null, parameter, parameters, contextPath: '', contentLength: method === 'POST' ? body.length : -1 };
  if (pathInfo) e.pathInfo = pathInfo;
  if (method === 'POST') e.postData = { length: body.length, type, contents: body.toString('utf8'), name: 'postData' };
  return e;
}

function stackOf(err, code) {
  const files = new Set(code.gs.map(f => f.name));
  const out = [];
  for (const line of String((err && err.stack) || '').split('\n')) {
    const m = /at (?:(\S+) \()?([^():]+):(\d+):\d+\)?/.exec(line);
    if (m && files.has(m[2])) out.push({ function: m[1] || '(anonymous)', lineNumber: Number(m[3]) });
  }
  return out;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('Request body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function send(res, status, type, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
const json = (res, status, obj) => send(res, status, 'application/json; charset=utf-8', JSON.stringify(obj));
const redirect = (res, location) => { res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' }); res.end(); };

function googlePage(title, message) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title></head>' +
    '<body style="font-family:system-ui,sans-serif;margin:40px;max-width:640px"><h1 style="font-size:20px">' + escapeHtml(title) + '</h1><p>' + escapeHtml(message) + '</p>' +
    '<p style="color:#666;font-size:13px">Local Apps Script emulator — Google shows its own page here. <a href="/__gas/">Dashboard</a></p></body></html>';
}

function signInPage(cont, owner) {
  const domain = domainOf(owner) || 'example.com';
  const people = [owner, 'staff@' + domain, 'outsider@other.example', 'anonymous'];
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign in (emulated)</title></head>' +
    '<body style="font-family:system-ui,sans-serif;margin:24px;max-width:520px"><h1 style="font-size:20px">Sign in (emulated)</h1>' +
    '<p>This web app needs a signed-in Google account. Google would show its sign-in page; pick who you are for this test.</p>' +
    '<form method="dialog" id="f"><label for="u">Account</label><br><input id="u" list="people" value="' + escapeHtml(owner) + '" style="width:100%;padding:8px;margin:6px 0">' +
    '<datalist id="people">' + people.map(p => '<option value="' + escapeHtml(p) + '">').join('') + '</datalist><button type="submit" style="padding:8px 14px">Continue</button></form>' +
    '<script>document.getElementById("f").addEventListener("submit",function(ev){ev.preventDefault();fetch("/__gas/api/identity",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({user:document.getElementById("u").value})}).then(function(){location.href=' + JSON.stringify(cont).replace(/</g, '\\u003c') + ';});});</script></body></html>';
}

/** HTTP server for a project, on 127.0.0.1 only (never exposed to the network). */
export function createLocalServer(project) {
  return http.createServer((req, res) => {
    project.handle(req, res).catch((err) => { try { send(res, 500, 'text/plain', 'Emulator error: ' + messageOf(err)); } catch { /* response already sent */ } });
  });
}
