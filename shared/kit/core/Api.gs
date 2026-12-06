/**
 * Api.gs — the ONLY server function the HTML client calls:
 *
 *   google.script.run.withSuccessHandler(...).api('records.list', { table: 'Customers', query: {...} })
 *
 * Why one dispatcher: every top-level function without a trailing underscore
 * is callable from any page this project serves (google.script.run), with the
 * deploying account's permissions when the web app runs "as me". Keeping one
 * public entry point plus an explicit route table makes the attack surface
 * reviewable. Helpers end with "_" (private: not callable from the client).
 *
 * Response envelope (always resolved, never thrown, so the client gets codes):
 *   { ok: true,  data: <client-safe value>, requestId }
 *   { ok: false, error: { code, message, details }, requestId }
 */
const API_ROUTES = {
  'session.get': {
    role: 'none',
    handler: (p, ctx) => ({ email: ctx.email, role: ctx.role, appName: appName_(), timeZone: tz_() })
  },

  // Generic CRUD over tables declared in SCHEMAS. Table-level and row-level
  // permissions come from each schema's `access` block (see Db.access_).
  'records.list': {
    role: 'none',
    handler: (p, ctx) => Db.query(requireTableName_(p.table), p.query || {}, ctx)
  },
  'records.get': {
    role: 'none',
    handler: (p, ctx) => {
      const rec = Db.get(requireTableName_(p.table), p.id, ctx);
      if (!rec) throw new AppError('NOT_FOUND', 'Record not found.');
      return rec;
    }
  },
  'records.create': {
    role: 'none',
    handler: (p, ctx) => Db.create(requireTableName_(p.table), p.record, ctx)
  },
  'records.update': {
    role: 'none',
    handler: (p, ctx) => Db.update(requireTableName_(p.table), p.id, p.patch, ctx, { expectedUpdatedAt: p.expectedUpdatedAt })
  },
  'records.delete': {
    role: 'none',
    handler: (p, ctx) => Db.remove(requireTableName_(p.table), p.id, ctx)
  },
  'records.bulkUpdate': {
    role: 'none',
    handler: (p, ctx) => Db.bulkUpdate(requireTableName_(p.table), p.ids, p.patch, ctx)
  },
  'records.bulkDelete': {
    role: 'none',
    handler: (p, ctx) => Db.bulkRemove(requireTableName_(p.table), p.ids, ctx)
  },
  'records.import': {
    role: 'none',
    handler: (p, ctx) => Db.importRows(requireTableName_(p.table), p.rows, ctx, p.offset)
  },
  'records.export': {
    role: 'viewer',
    handler: (p, ctx) => {
      const name = requireTableName_(p.table);
      const result = Db.query(name, Object.assign({}, p.query || {}, { page: 1, pageSize: 500 }), ctx);
      const fields = Object.keys(SCHEMAS[name].fields).filter(f => !SCHEMAS[name].fields[f].hidden);
      return { filename: name + '-' + formatDate_(new Date(), 'yyyyMMdd-HHmm') + '.csv', csv: toCsv_(fields, result.rows), truncated: result.total > result.rows.length };
    }
  },

  // Background jobs (Jobs.gs). Only job types (JOB_HANDLERS / APP_JOB_HANDLERS) with
  // `clientCanStart: true` can be started from the UI.
  'jobs.start': { role: 'editor', handler: (p, ctx) => optionalModule_('Jobs').enqueue(p.type, p.params || {}, ctx, { fromClient: true }) },
  'jobs.get': { role: 'viewer', handler: (p) => optionalModule_('Jobs').get(p.id) },
  'jobs.list': { role: 'viewer', handler: (p) => optionalModule_('Jobs').list(p.limit) },
  'jobs.cancel': { role: 'editor', handler: (p) => optionalModule_('Jobs').cancel(p.id) },

  // Operations
  'logs.recent': { role: 'admin', handler: (p) => Log.recent(p.limit, p.level) },
  'triggers.list': { role: 'admin', handler: () => optionalModule_('Triggers').list() },
  'triggers.install': { role: 'admin', handler: () => optionalModule_('Triggers').installAll() },

  // Automations (Triggers.gs): the jobs the app does by itself, run inside one hourly trigger; the ⚡ panel
  // (shared/ui/automations.js) turns them on and off, times them, runs them now and shows Google's limits.
  'automations.list': { role: 'admin', handler: () => optionalModule_('Automations').list() },
  'automations.save': { role: 'admin', handler: (p) => optionalModule_('Automations').save(p) },
  'automations.run': { role: 'admin', handler: (p) => optionalModule_('Automations').runNow(p) },
  'automations.scheduler': { role: 'admin', handler: (p) => optionalModule_('Automations').setScheduler(p) }
};

/**
 * Jobs.gs, Triggers.gs and DriveFiles.gs are optional; their routes explain what's missing
 * instead of failing with INTERNAL. (Top-level const names are not properties of the global
 * object, so each module needs its own typeof check.) Automations lives in Triggers.gs.
 */
function optionalModule_(name) {
  const found = name === 'Jobs' ? (typeof Jobs !== 'undefined' ? Jobs : null)
    : name === 'Triggers' ? (typeof Triggers !== 'undefined' ? Triggers : null)
    : name === 'Automations' ? (typeof Automations !== 'undefined' ? Automations : null)
    : name === 'DriveFiles' ? (typeof DriveFiles !== 'undefined' ? DriveFiles : null) : null;
  if (!found) throw new AppError('CONFIG', (name === 'Automations' ? 'Triggers' : name) + '.gs is not part of this project.');
  return found;
}

/**
 * Public entry point for google.script.run.
 * @param {string} action key of API_ROUTES
 * @param {Object=} payload
 * @param {string=} sessionToken password sign-in only (modules/Accounts.gs); gasRun() sends it.
 *   There are no cookies in HtmlService, so the token travels with every call.
 */
function api(action, payload, sessionToken) {
  return handleRequest_(action, payload, null, sessionToken);
}

/** Shared by api() and any JSON endpoint in doPost. */
function handleRequest_(action, payload, ctxOverride, sessionToken) {
  const requestId = Utilities.getUuid().slice(0, 8);
  const started = Date.now();
  let ctx = null;
  try {
    const route = getRoute_(action);
    if (!route) throw new AppError('NOT_FOUND', 'Unknown action.');
    ctx = ctxOverride || Auth.context(typeof sessionToken === 'string' ? sessionToken : '');
    // A temporary password must be replaced before anything else (auth.* routes stay open).
    if (ctx.mustChange && String(action).indexOf('auth.') !== 0) {
      throw new AppError('UNAUTHENTICATED', 'Choose a new password to continue.', { mustChange: true });
    }
    Auth.require(ctx, route.role);
    const data = route.handler(payload && typeof payload === 'object' ? payload : {}, ctx);
    const ms = Date.now() - started;
    if (ms > 10000) Log.warn('api', action + ' was slow', { ms: ms, requestId: requestId });
    return { ok: true, data: toClientSafe_(data), requestId: requestId };
  } catch (caught) {
    let err = caught;
    // Db refuses an anonymous caller with FORBIDDEN; with password sign-in on, the useful answer is "sign in".
    if (err instanceof AppError && err.code === 'FORBIDDEN' && ctx && !ctx.email && !ctxOverride && authMode_() !== 'google') {
      err = new AppError('UNAUTHENTICATED', ctx.sessionEnded ? 'Your session has ended. Sign in again.' : 'Sign in to continue.');
    }
    const known = err instanceof AppError;
    if (!known || err.code === 'INTERNAL' || err.code === 'CONFIG' || err.code === 'UPSTREAM') {
      Log.error('api', String(action) + ' failed', err, { requestId: requestId });
    }
    return {
      ok: false,
      error: {
        code: known ? err.code : 'INTERNAL',
        // Unknown errors may contain internals (sheet names, stack): show a reference instead.
        message: known ? err.message : 'Something went wrong on the server. Reference: ' + requestId,
        details: known ? toClientSafe_(err.details) : null
      },
      requestId: requestId
    };
  } finally {
    Log.flush();
  }
}

/**
 * Core routes, then the project's APP_ROUTES (templates/data/AppRoutes.gs),
 * then routes of feature modules (templates/modules/*, listed by
 * kitModules_ in Config.gs). Resolved at call time, so file order does not
 * matter. Keys must be unique across all of them (tests check this).
 */
function getRoute_(action) {
  if (typeof action !== 'string') return null;
  const has = (obj) => obj && Object.prototype.hasOwnProperty.call(obj, action);
  if (has(API_ROUTES)) return API_ROUTES[action];
  if (typeof APP_ROUTES !== 'undefined' && has(APP_ROUTES)) return APP_ROUTES[action];
  const mod = kitModules_().filter(m => has(m.routes))[0];
  return mod ? mod.routes[action] : null;
}

function requireTableName_(name) {
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SCHEMAS, name) || SCHEMAS[name].internal) {
    throw new AppError('NOT_FOUND', 'Unknown table.');
  }
  return name;
}
