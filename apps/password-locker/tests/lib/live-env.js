/**
 * Runs the real server (every src/*.gs file, in one global scope as Apps Script does) on the
 * gas-fakes Google services. Each exec() is a fresh execution with fresh globals, like a live request:
 * nothing but the fakes' state (sheets, properties, cache, Drive, mail, triggers) survives between calls.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nodeCrypto = require('crypto');
const { createGasFakes, emptyState } = require('./gas-fakes');
const { deploymentSource } = require('../../tools/lib/deployment');

const SRC = path.join(__dirname, '..', '..', 'src');

/** All .gs files concatenated, with an optional deployment target filled into Deployment.gs. */
function serverSource(target) {
  return fs.readdirSync(SRC).filter((f) => f.endsWith('.gs')).sort().map((f) => {
    let code = fs.readFileSync(path.join(SRC, f), 'utf8');
    if (f === 'Deployment.gs' && target) code = deploymentSource(code, target);
    return '/* ===== ' + f + ' ===== */\n' + code;
  }).join('\n;\n');
}

function htmlFiles() {
  const files = {};
  fs.readdirSync(SRC).filter((f) => f.endsWith('.html')).forEach((f) => {
    files[f.replace(/\.html$/, '')] = fs.readFileSync(path.join(SRC, f), 'utf8');
  });
  return files;
}

/**
 * opts: { owner, bound (default true), spreadsheetId, deployment: { spreadsheetId }, webAppUrl, state, ui }
 */
function createLiveEnv(opts) {
  const o = opts || {};
  let activeUser = '';
  let currentCtx = null;
  const logs = [];
  const state = o.state || emptyState({ spreadsheetId: o.spreadsheetId });
  const fakes = createGasFakes({
    state,
    crypto: nodeCrypto,
    timeZone: 'Asia/Kolkata',
    bound: o.bound !== false,
    webAppUrl: o.webAppUrl === undefined ? 'https://script.google.com/macros/s/LOCAL/exec' : o.webAppUrl,
    activeUser: () => activeUser,
    effectiveUser: () => o.owner || 'owner@acme.example',
    files: htmlFiles(),
    templateGlobals: () => ({ include: currentCtx.include }),
    ui: o.ui,
    onLog: (level, text) => logs.push({ level, text })
  });
  const script = new vm.Script(serverSource(o.deployment), { filename: 'passlocker-server.js' });

  /**
   * Calls a top-level server function in a fresh execution. activeUser = the Google account
   * Session.getActiveUser() reports; ui = run as a spreadsheet menu item. Results are copied the way
   * google.script.run copies them (raw: return the object as is, e.g. doGet's HtmlOutput).
   */
  function exec(fn, args, how) {
    const h = how || {};
    activeUser = h.activeUser || '';
    currentCtx = vm.createContext(Object.assign({}, fakes.globals));
    script.runInContext(currentCtx);
    if (typeof currentCtx[fn] !== 'function') throw new Error('Script function not found: ' + fn);
    const run = () => currentCtx[fn].apply(null, args || []);
    const result = h.ui ? fakes.withUi(run) : run();
    if (h.raw) return result;
    return result === undefined ? null : JSON.parse(JSON.stringify(result));
  }

  /** apiDispatch from the web app (the browser's google.script.run call). */
  function api(action, payload, token, activeEmail) {
    return exec('apiDispatch', [action, payload || {}, token], { activeUser: activeEmail });
  }

  return { fakes, state, logs, exec, api };
}

module.exports = { createLiveEnv, serverSource, htmlFiles };
