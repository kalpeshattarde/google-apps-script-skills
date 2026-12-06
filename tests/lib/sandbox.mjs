// sandbox.mjs — isolated staging & fault-injection harness for Google Apps Script.
// Provides non-destructive test execution, role switching, webhook simulation,
// background job step-testing, MCP bridging, and fault injection (locks, quotas, timeouts).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createGasEnvironment } from './gas-mocks.mjs';
import { BACKEND_FILES, MODULE_FILES, INTEGRATION_FILES } from './load-gs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const DEFAULT_FILES = [
  ...BACKEND_FILES,
  ...INTEGRATION_FILES,
  ...MODULE_FILES
];

/**
 * Deep clones sheet cells (values and formulas) and metadata.
 */
function cloneSheetRows(rows) {
  return rows.map(r => r.map(c => ({
    v: c.v instanceof Date ? new Date(c.v.getTime()) : c.v,
    f: c.f
  })));
}

/**
 * Creates an isolated staging sandbox.
 * @param {object} options
 */
export function createSandbox(options = {}) {
  const files = options.files || DEFAULT_FILES;
  let currentUser = options.activeUser || 'owner@example.com';
  let currentRole = options.role || (currentUser === 'owner@example.com' ? 'admin' : 'viewer');

  const envOptions = {
    ...options,
    activeUser: () => currentUser
  };

  const { globals, state } = createGasEnvironment(envOptions);

  // Set initial secrets if provided
  if (options.secrets) {
    for (const [k, v] of Object.entries(options.secrets)) {
      state.scriptProps.set(k, String(v));
    }
  }

  const vmGlobals = {
    ...globals,
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Promise, Map, Set,
    isFinite, isNaN, parseInt, parseFloat
  };

  const ctx = vm.createContext(vmGlobals);

  // Load requested .gs files into VM context
  for (const rel of files) {
    const fullPath = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
    if (fs.existsSync(fullPath)) {
      const code = fs.readFileSync(fullPath, 'utf8');
      vm.runInContext(code, ctx, { filename: rel });
    }
  }

  function run(code) {
    return vm.runInContext(code, ctx);
  }

  // Ensure database is set up if requested
  if (options.setupDb !== false) {
    run('setupDatabase()');
  }

  // Ensure default admin user is present
  if (currentUser === 'owner@example.com') {
    try {
      run(`
        if (SCHEMAS.Users) {
          const userSheet = getSpreadsheet_().getSheetByName(SCHEMAS.Users.sheet);
          if (userSheet && userSheet.getLastRow() < 2) {
            userSheet.getRange(2, 1, 1, 3).setValues([['owner@example.com', 'admin', true]]);
            Auth.invalidate();
          }
        }
      `);
    } catch (_) {}
  }

  // Seed data if provided
  if (options.seed) {
    if (typeof options.seed === 'function') {
      options.seed({ run, state, seedTable });
    } else if (typeof options.seed === 'object') {
      for (const [table, rows] of Object.entries(options.seed)) {
        seedTable(table, rows);
      }
    }
  }

  function seedTable(tableName, rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    run(`
      (function() {
        const t = Db.table_(${JSON.stringify(tableName)});
        const sheet = t.sheet;
        const now = new Date();
        const records = ${JSON.stringify(rows)}.map(row => {
          const rec = Object.assign({}, row);
          Object.keys(t.schema.fields).forEach(f => {
            const field = t.schema.fields[f];
            if (field.type === 'id' && !rec[f]) rec[f] = Utilities.getUuid();
            if ((field.auto === 'create' || field.auto === 'update') && !rec[f]) rec[f] = now;
          });
          return rec;
        });
        const start = sheet.getLastRow() + 1;
        const grid = records.map(r => t.headers.map(h => Db.toCell_(t.schema.fields[h], r[h])));
        sheet.getRange(start, 1, grid.length, t.headers.length).setValues(grid);
        Db.invalidate_(${JSON.stringify(tableName)});
      })()
    `);
  }

  /**
   * Captures an in-memory snapshot of the sandbox state.
   */
  function snapshot() {
    const sheetsMap = new Map();
    for (const [name, sheet] of state.spreadsheet.sheets) {
      sheetsMap.set(name, {
        name: sheet.name,
        rows: cloneSheetRows(sheet.rows),
        formats: sheet.formats.map(f => ({ ...f })),
        validations: sheet.validations.map(v => ({ ...v })),
        frozen: sheet.frozen
      });
    }

    return {
      currentUser,
      currentRole,
      sheets: sheetsMap,
      scriptProps: new Map(state.scriptProps),
      cache: new Map(state.cache),
      triggers: state.triggers.map(t => ({ ...t })),
      mailQuota: state.mailQuota,
      mail: state.mail.map(m => ({ ...m })),
      logs: state.logs.map(l => [...l]),
      lockContention: state.lockContention,
      calendarEvents: state.calendarEvents.map(e => ({ ...e }))
    };
  }

  /**
   * Restores an in-memory snapshot.
   */
  function restore(snap) {
    currentUser = snap.currentUser;
    currentRole = snap.currentRole;
    state.scriptProps = new Map(snap.scriptProps);
    state.cache = new Map(snap.cache);
    state.triggers = snap.triggers.map(t => ({ ...t }));
    state.mailQuota = snap.mailQuota;
    state.mail = snap.mail.map(m => ({ ...m }));
    state.logs = snap.logs.map(l => [...l]);
    state.lockContention = snap.lockContention;
    state.calendarEvents = snap.calendarEvents.map(e => ({ ...e }));

    // Restore sheets
    state.spreadsheet.sheets.clear();
    for (const [name, snapSheet] of snap.sheets) {
      const sheet = state.spreadsheet.insertSheet(name);
      sheet.name = snapSheet.name;
      sheet.rows = cloneSheetRows(snapSheet.rows);
      sheet.formats = snapSheet.formats.map(f => ({ ...f }));
      sheet.validations = snapSheet.validations.map(v => ({ ...v }));
      sheet.frozen = snapSheet.frozen;
    }

    // Clear role/user cache and Db row memoization in Apps Script
    run('if (typeof Db !== "undefined") Db.cache_ = {}; Auth.invalidate();');
  }

  /**
   * Executes a callback within a temporary rollback block.
   */
  async function withRollback(fn) {
    const snap = snapshot();
    try {
      return await fn(sandboxInterface);
    } finally {
      restore(snap);
    }
  }

  /**
   * Switch the active user identity and role.
   */
  function as(email, role) {
    if (!email) {
      currentUser = '';
      currentRole = 'none';
      run('Auth.invalidate()');
      return sandboxInterface;
    }

    currentUser = email;
    currentRole = role || 'viewer';

    // If a role was specified, upsert into _Users sheet so Auth resolves it
    if (role) {
      const roleJson = JSON.stringify(role);
      const emailJson = JSON.stringify(email);
      run(`
        (function() {
          if (!SCHEMAS.Users) return;
          const found = Db.get('Users', ${emailJson});
          if (found) {
            Db.setFields('Users', ${emailJson}, { role: ${roleJson}, active: true });
          } else {
            Db.create('Users', { email: ${emailJson}, role: ${roleJson}, active: true });
          }
          Auth.invalidate();
        })();
      `);
    } else {
      run('Auth.invalidate()');
    }

    return sandboxInterface;
  }

  /**
   * Dispatches an API call as the current user.
   */
  function api(action, payload) {
    const actionStr = JSON.stringify(action);
    const payloadStr = JSON.stringify(payload || {});
    return run(`api(${actionStr}, ${payloadStr})`);
  }

  /**
   * Simulates web app doGet.
   */
  function doGet(params = {}) {
    const e = {
      parameter: params,
      parameters: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v : [v]])),
      queryString: Object.entries(params).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&')
    };
    return run(`doGet(${JSON.stringify(e)})`);
  }

  /**
   * Simulates inbound webhook doPost.
   */
  function doPost({ source, key, body = {}, parameter = {} } = {}) {
    const rawContent = typeof body === 'string' ? body : JSON.stringify(body);
    const e = {
      parameter: {
        source,
        ...(key ? { key } : {}),
        ...parameter
      },
      postData: {
        contents: rawContent,
        length: rawContent.length,
        name: 'postData',
        type: 'application/json'
      }
    };
    return run(`doPost(${JSON.stringify(e)})`);
  }

  /**
   * Invokes a trigger handler.
   */
  function trigger(handlerName, event = {}) {
    return run(`${handlerName}(${JSON.stringify(event)})`);
  }

  /**
   * Enqueues or steps a background job.
   */
  function job(type, opts = {}) {
    if (opts.action === 'start') {
      return run(`Jobs.start(${JSON.stringify(type)}, ${JSON.stringify(opts.params || {})})`);
    }
    if (opts.action === 'step') {
      return run(`Jobs.stepJob_(${JSON.stringify(opts.jobId)})`);
    }
    // Default: runJobs trigger
    return run('runJobs()');
  }

  /**
   * Dispatches an MCP AgentApi tool call.
   */
  function mcp(method, params = {}, apiKey) {
    const key = apiKey || state.scriptProps.get('AGENT_API_KEY') || '';
    const body = {
      jsonrpc: '2.0',
      id: Math.floor(Math.random() * 10000) + 1,
      method,
      params,
      apiKey: key
    };
    const res = doPost({ source: 'agent', body });
    const content = res && typeof res.getContent === 'function' ? res.getContent() : res;
    return typeof content === 'string' ? JSON.parse(content) : content;
  }

  /**
   * Re-runs setupDatabase to check migrations.
   */
  function migrateSchemas() {
    return run('setupDatabase()');
  }

  /**
   * Fault injection: lock contention.
   */
  function injectLockContention(enable = true) {
    state.lockContention = Boolean(enable);
  }

  /**
   * Fault injection: quota limits.
   */
  function injectQuota({ mail, whatsapp } = {}) {
    if (mail !== undefined) state.mailQuota = Number(mail);
    if (whatsapp !== undefined) state.scriptProps.set('WHATSAPP_DAILY_LIMIT', String(whatsapp));
  }

  /**
   * Fault injection: HTTP mock/disruption.
   */
  function injectHttp(responder) {
    if (typeof responder === 'function') {
      state.fetchResponder = responder;
    } else if (responder && typeof responder === 'object') {
      state.fetchResponder = (url, params) => {
        for (const [pattern, resp] of Object.entries(responder)) {
          if (url.includes(pattern)) {
            if (typeof resp === 'function') return resp(url, params);
            return resp;
          }
        }
        return { status: 200, body: '{}' };
      };
    }
  }

  /**
   * Fault injection: simulate short execution budget for background jobs.
   */
  function injectExecutionBudget(budgetMs) {
    run(`JOBS_CONFIG.BUDGET_MS = ${Number(budgetMs)};`);
  }

  /**
   * Returns rows of a table as objects.
   */
  function getTable(name) {
    if (name.startsWith('_')) {
      const sheet = state.spreadsheet.getSheetByName(name);
      return sheet ? sheet.toObjects() : [];
    }
    return run(`Db.all(${JSON.stringify(name)})`);
  }

  /**
   * Gets a sheet by name.
   */
  function getSheet(name) {
    return state.spreadsheet.getSheetByName(name);
  }

  /**
   * Gets all logged entries from the _Logs sheet.
   */
  function getLogSheetRows() {
    try {
      const sheet = state.spreadsheet.getSheetByName(run('APP.LOG_SHEET'));
      return sheet ? sheet.toObjects() : [];
    } catch (_) {
      return [];
    }
  }

  /**
   * Asserts that none of the provided secret values appear in the logs.
   */
  function assertNoSecretsInLogs(secretsList) {
    const logRows = getLogSheetRows();
    const consoleLogs = state.logs;
    const allText = JSON.stringify(logRows) + JSON.stringify(consoleLogs);

    for (const secret of secretsList) {
      if (secret && secret.length >= 4 && allText.includes(secret)) {
        throw new Error(`Security defect: Plain-text secret "${secret.slice(0, 3)}..." was found in logs!`);
      }
    }
    return true;
  }

  /**
   * Asserts formula cells in a column remain formula strings.
   */
  function assertFormulasIntact(tableName, formulaColLetter) {
    const sheet = state.spreadsheet.getSheetByName(tableName);
    if (!sheet) throw new Error(`Table sheet not found: ${tableName}`);
    const formulas = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), sheet.getLastColumn()).getFormulas();
    const colIdx = formulaColLetter.toUpperCase().charCodeAt(0) - 65;

    for (let r = 0; r < formulas.length; r++) {
      const formula = formulas[r][colIdx];
      if (formula && !formula.startsWith('=')) {
        throw new Error(`Formula cell in row ${r + 2} column ${formulaColLetter} was overwritten with plain text: ${formula}`);
      }
    }
    return true;
  }

  const sandboxInterface = {
    run,
    ctx,
    state,
    as,
    api,
    doGet,
    doPost,
    trigger,
    job,
    mcp,
    seed: seedTable,
    snapshot,
    restore,
    withRollback,
    injectLockContention,
    injectQuota,
    injectHttp,
    injectExecutionBudget,
    getTable,
    getSheet,
    getLogSheetRows,
    assertNoSecretsInLogs,
    assertFormulasIntact,
    migrateSchemas,
    getSecrets: () => Object.fromEntries(state.scriptProps),
    getSecret: k => state.scriptProps.get(k) || null,
    setSecret: (k, v) => state.scriptProps.set(k, String(v)),
    getSentMail: () => state.mail.slice(),
    currentUser: () => currentUser,
    currentRole: () => currentRole
  };

  return sandboxInterface;
}
