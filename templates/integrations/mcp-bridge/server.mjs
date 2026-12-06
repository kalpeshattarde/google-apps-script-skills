#!/usr/bin/env node
// Minimal MCP (Model Context Protocol) server over stdio that forwards tool
// calls to an Apps Script web app running templates/integrations/AgentApi.gs.
// No dependencies; Node 18+ (global fetch).
//
// Why a bridge: MCP clients talk JSON-RPC over stdio (or Streamable HTTP with
// headers/status codes). Apps Script web apps cannot read request headers or
// set status codes, so the web app speaks plain JSON and this process speaks MCP.
//
// Configure (Claude Code):
//   claude mcp add gas-sheets -e GAS_AGENT_URL="https://script.google.com/macros/s/…/exec" \
//     -e GAS_AGENT_KEY="…" -- node /absolute/path/to/server.mjs
//
// stdout carries protocol messages only; diagnostics go to stderr.
import { createInterface } from 'node:readline';

const URL_ = process.env.GAS_AGENT_URL;
const KEY = process.env.GAS_AGENT_KEY;
const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const tableArg = { type: 'string', description: 'Table name from describe_tables' };
const TOOLS = [
  {
    name: 'describe_tables',
    description: 'List the tables this Apps Script app exposes to agents, with fields, types and access.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    method: 'tables.describe'
  },
  {
    name: 'list_records',
    description: 'Search/filter/sort/paginate records in a table. Filters: {field: value | [values] | {gte,lte,contains}}.',
    inputSchema: {
      type: 'object',
      properties: {
        table: tableArg,
        search: { type: 'string' },
        filters: { type: 'object' },
        sort: { type: 'object', properties: { field: { type: 'string' }, dir: { type: 'string', enum: ['asc', 'desc'] } } },
        page: { type: 'integer', minimum: 1 },
        pageSize: { type: 'integer', minimum: 1, maximum: 100 }
      },
      required: ['table'],
      additionalProperties: false
    },
    method: 'records.list',
    toParams: a => ({ table: a.table, query: { search: a.search, filters: a.filters, sort: a.sort, page: a.page, pageSize: a.pageSize } })
  },
  {
    name: 'get_record',
    description: 'Fetch one record by key.',
    inputSchema: { type: 'object', properties: { table: tableArg, id: { type: 'string' } }, required: ['table', 'id'], additionalProperties: false },
    method: 'records.get'
  },
  {
    name: 'create_record',
    description: 'Create a record. Server validates fields; unknown fields are ignored.',
    inputSchema: { type: 'object', properties: { table: tableArg, record: { type: 'object' } }, required: ['table', 'record'], additionalProperties: false },
    method: 'records.create'
  },
  {
    name: 'update_record',
    description: 'Update fields of a record. Pass expectedUpdatedAt from a prior read to avoid overwriting newer changes.',
    inputSchema: {
      type: 'object',
      properties: { table: tableArg, id: { type: 'string' }, patch: { type: 'object' }, expectedUpdatedAt: { type: 'string' } },
      required: ['table', 'id', 'patch'],
      additionalProperties: false
    },
    method: 'records.update'
  },
  {
    name: 'start_job',
    description: 'Queue an allowlisted background job. Returns immediately with a job id; poll get_job.',
    inputSchema: { type: 'object', properties: { type: { type: 'string' }, params: { type: 'object' } }, required: ['type'], additionalProperties: false },
    method: 'jobs.start'
  },
  {
    name: 'get_job',
    description: 'Status and progress of a background job.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    method: 'jobs.get'
  }
];

let nextRpcId = 1;

async function callAppsScript(method, params) {
  if (!URL_ || !KEY) throw new Error('Set GAS_AGENT_URL and GAS_AGENT_KEY environment variables.');
  const url = URL_ + (URL_.includes('?') ? '&' : '?') + 'source=agent';
  // Apps Script answers POST with a 302 to script.googleusercontent.com; fetch follows it (as GET), which is what Apps Script expects.
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextRpcId++, method, params, apiKey: KEY }),
    redirect: 'follow',
    signal: AbortSignal.timeout(90_000)
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Apps Script returned non-JSON (HTTP ${res.status}). Check the deployment URL and that it is deployed as a web app. Body starts: ${text.slice(0, 200)}`);
  }
  if (data.error) {
    const e = new Error(`${data.error.code}: ${data.error.message}`);
    e.data = data.error.data;
    throw e;
  }
  return data.result;
}

function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}
function replyError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

export async function handle(msg) {
  const { id, method, params } = msg;
  const isRequest = id !== undefined && id !== null;
  switch (method) {
    case 'initialize': {
      const requested = params && params.protocolVersion;
      const version = SUPPORTED_VERSIONS.includes(requested) ? requested : SUPPORTED_VERSIONS[1];
      return reply(id, {
        protocolVersion: version,
        capabilities: { tools: {} },
        serverInfo: { name: 'gas-agent-bridge', version: '1.0.0' },
        instructions: 'Tools read and write allowlisted Google Sheets tables through an Apps Script web app. Call describe_tables first.'
      });
    }
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return; // notifications get no response
    case 'ping':
      return reply(id, {});
    case 'tools/list':
      return reply(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    case 'tools/call': {
      const tool = TOOLS.find(t => t.name === (params && params.name));
      if (!tool) return replyError(id, -32602, `Unknown tool: ${params && params.name}`);
      const args = (params && params.arguments) || {};
      try {
        const result = await callAppsScript(tool.method, tool.toParams ? tool.toParams(args) : args);
        return reply(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] });
      } catch (err) {
        // Tool failures are results with isError, so the model can read and react to them.
        return reply(id, { content: [{ type: 'text', text: String(err.message) + (err.data ? '\n' + JSON.stringify(err.data) : '') }], isError: true });
      }
    }
    default:
      if (isRequest) return replyError(id, -32601, `Method not found: ${method}`);
  }
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const rl = createInterface({ input: process.stdin });
  rl.on('line', line => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return replyError(null, -32700, 'Parse error');
    }
    Promise.resolve(handle(msg)).catch(err => {
      process.stderr.write(`[gas-agent-bridge] ${err.stack || err}\n`);
      if (msg.id !== undefined) replyError(msg.id, -32603, 'Internal error');
    });
  });
  process.stderr.write('[gas-agent-bridge] ready\n');
}
