/**
 * AgentApi.gs — a JSON-RPC endpoint that lets AI agents and tools read and
 * write ALLOWLISTED tables (replaces the original "MCP bridge", Module 9).
 *
 * What changed and why:
 *  - The original exposed `mcp_trigger_function`, which called ANY global
 *    function by name (this[params.functionName]()) — remote code execution
 *    for anyone holding the key. Here only listed methods, tables and job
 *    types exist.
 *  - It read any sheet (including logs and secrets). Here tables must be in
 *    AGENT_TABLES and go through Db/Validate like the UI does.
 *  - It is not an MCP server. MCP clients speak MCP over stdio or HTTP with
 *    headers and status codes Apps Script cannot read or set. To use this
 *    from Claude Code or another MCP client, run the small stdio bridge in
 *    templates/integrations/mcp-bridge/ which forwards MCP tool calls here.
 *
 * Request:  POST <web app /exec URL>?source=agent
 *           body {"jsonrpc":"2.0","id":1,"method":"records.list","params":{...},"apiKey":"…"}
 * Script Properties: AGENT_API_KEY, optional AGENT_ROLE (default viewer).
 *   Both layers apply: a table must allow the operation in AGENT_TABLES AND
 *   the schema's access rules must allow AGENT_ROLE (writes usually need editor).
 * Rate limit: AGENT_RATE_PER_MIN requests per minute (approximate CacheService
 *   counter — concurrent requests can overshoot slightly).
 */
const AGENT_TABLES = {
  // table: { read: true, write: false }
  Customers: { read: true, write: false },
  Members: { read: true, write: false },
  Tasks: { read: true, write: true },
  Payments: { read: true, write: false }
};
const AGENT_JOB_TYPES = ['auditMissingEmails'];
const AGENT_RATE_PER_MIN = 60;

function handleAgentRequest_(e) {
  let id = null;
  try {
    const body = safeJsonParse_(e && e.postData ? e.postData.contents : '', null);
    if (!body || typeof body !== 'object') return rpcError_(null, -32700, 'Parse error');
    id = body.id === undefined ? null : body.id;

    const expected = getSetting_('AGENT_API_KEY', '');
    const provided = body.apiKey || (e.parameter && e.parameter.key);
    if (!expected || !safeEqual_(provided, expected)) return rpcError_(id, 401, 'Unauthorized');

    const cache = CacheService.getScriptCache();
    const bucket = 'agent:rate:' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(bucket) || 0) + 1;
    cache.put(bucket, String(count), 120);
    if (count > AGENT_RATE_PER_MIN) return rpcError_(id, 429, 'Rate limit exceeded; retry next minute');

    const method = String(body.method || '');
    const params = body.params && typeof body.params === 'object' ? body.params : {};
    const ctx = { email: 'agent@local', role: getSetting_('AGENT_ROLE', 'viewer') };
    const result = agentDispatch_(method, params, ctx);
    return { jsonrpc: '2.0', id: id, result: toClientSafe_(result) };
  } catch (err) {
    const known = err instanceof AppError;
    if (!known) Log.error('agent', 'Agent request failed', err);
    return rpcError_(id, known ? err.code : -32603, known ? err.message : 'Internal error', known ? toClientSafe_(err.details) : null);
  }
}

function agentDispatch_(method, p, ctx) {
  const table = (op) => {
    const name = String(p.table || '');
    const rule = Object.prototype.hasOwnProperty.call(AGENT_TABLES, name) ? AGENT_TABLES[name] : null;
    if (!rule || !rule[op]) throw new AppError('FORBIDDEN', 'Table not available to agents for ' + op + '.');
    return name;
  };
  switch (method) {
    case 'tables.describe':
      return Object.keys(AGENT_TABLES).map(name => ({
        table: name,
        access: AGENT_TABLES[name],
        key: SCHEMAS[name].key || 'id',
        fields: Object.keys(SCHEMAS[name].fields).filter(f => !SCHEMAS[name].fields[f].hidden).map(f => {
          const fd = SCHEMAS[name].fields[f];
          return { name: f, type: fd.type, required: !!fd.required, values: fd.values || null, readOnly: !!(fd.readOnly || fd.auto || fd.computed || fd.type === 'id') };
        })
      }));
    case 'records.list': {
      const q = p.query || {};
      return Db.query(table('read'), Object.assign({}, q, { pageSize: Math.min(Number(q.pageSize) || 25, 100) }), ctx);
    }
    case 'records.get':
      return Db.get(table('read'), p.id, ctx);
    case 'records.create':
      return Db.create(table('write'), p.record, ctx);
    case 'records.update':
      return Db.update(table('write'), p.id, p.patch, ctx, { expectedUpdatedAt: p.expectedUpdatedAt });
    case 'jobs.start':
      if (AGENT_JOB_TYPES.indexOf(p.type) === -1) throw new AppError('FORBIDDEN', 'Job type not available to agents.');
      return Jobs.enqueue(p.type, p.params || {}, ctx); // returns immediately; poll jobs.get
    case 'jobs.get':
      return Jobs.get(p.id);
    default:
      throw new AppError('NOT_FOUND', 'Unknown method "' + method + '".');
  }
}

function rpcError_(id, code, message, data) {
  return { jsonrpc: '2.0', id: id, error: { code: code, message: message, data: data || null } };
}
