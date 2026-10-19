#!/usr/bin/env node
// tools/sandbox.mjs — CLI staging & chaos testing tool for Google Apps Script.
// Provides safe, isolated local execution of APIs, webhooks, background jobs,
// MCP bridges, and schema migrations with zero risk to production data.
//
// Usage:
//   node tools/sandbox.mjs api <action> [payloadJson] [--role <role>] [--user <email>]
//   node tools/sandbox.mjs webhook <source> <fixtureJsonOrPath> [--key <secret>]
//   node tools/sandbox.mjs job <jobType> [paramsJson] [--budget <ms>]
//   node tools/sandbox.mjs mcp <method> [paramsJson] [--role <role>]
//   node tools/sandbox.mjs migrate-check
//   node tools/sandbox.mjs run-suite
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createSandbox } from '../tests/lib/sandbox.mjs';

const args = process.argv.slice(2);
const command = args[0];

function parseFlag(flagName, defaultValue = null) {
  const idx = args.indexOf(flagName);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return defaultValue;
}

function parseJsonArg(val, defaultObj = {}) {
  if (!val) return defaultObj;
  const str = String(val).trim();
  if (fs.existsSync(str)) {
    try {
      return JSON.parse(fs.readFileSync(str, 'utf8'));
    } catch (e) {
      console.error(`Error parsing JSON file ${str}:`, e.message);
      process.exit(1);
    }
  }
  try {
    return JSON.parse(str);
  } catch (e) {
    console.error(`Invalid JSON parameter "${str}":`, e.message);
    process.exit(1);
  }
}

function printHelp() {
  console.log(`
Google Apps Script Sandbox & Chaos Staging CLI

Commands:
  api <action> [payloadJson] [--role <role>] [--user <email>]
    Execute an API route inside the sandbox.
    Example: node tools/sandbox.mjs api records.list '{"table":"Customers"}' --role viewer

  webhook <source> <jsonOrFile> [--key <secret>]
    Deliver a webhook payload to doPost and process via inbox queue.
    Example: node tools/sandbox.mjs webhook razorpay '{"event":"payment.captured"}' --key secret

  job <type> [paramsJson] [--budget <ms>]
    Start and execute a background job with time budget tracking.
    Example: node tools/sandbox.mjs job auditMissingEmails '{"table":"Customers"}'

  mcp <method> [paramsJson] [--role <role>]
    Dispatch an MCP AgentApi call.
    Example: node tools/sandbox.mjs mcp tables.describe

  migrate-check
    Verify database schema migration non-destructively against custom columns.

  run-suite
    Run the comprehensive production edge cases and chaos test suite.
`);
}

async function main() {
  if (!command || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  switch (command) {
    case 'api': {
      const action = args[1];
      if (!action) {
        console.error('Error: action required. Example: node tools/sandbox.mjs api records.list');
        process.exit(1);
      }
      const payload = parseJsonArg(args[2] && !args[2].startsWith('--') ? args[2] : null, {});
      const role = parseFlag('--role', 'admin');
      const user = parseFlag('--user', 'owner@example.com');

      const sb = createSandbox();
      sb.as(user, role);

      console.log(`[Sandbox API] Invoking "${action}" as ${user} (${role})...`);
      const result = sb.api(action, payload);
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exit(1);
      break;
    }

    case 'webhook': {
      const source = args[1];
      const payloadRaw = args[2] && !args[2].startsWith('--') ? args[2] : null;
      if (!source || !payloadRaw) {
        console.error('Error: source and payload required. Example: node tools/sandbox.mjs webhook razorpay \'{"event":"ping"}\'');
        process.exit(1);
      }
      const key = parseFlag('--key', 'test-webhook-key');
      const body = parseJsonArg(payloadRaw, {});

      const sb = createSandbox({
        secrets: {
          [`WEBHOOK_KEY_${source.toUpperCase()}`]: key
        }
      });

      console.log(`[Sandbox Webhook] Delivering webhook for source="${source}"...`);
      const postRes = sb.doPost({ source, key, body });
      const postJson = JSON.parse(postRes.getContent());
      console.log('doPost Response:', JSON.stringify(postJson, null, 2));

      if (postJson.ok) {
        console.log('[Sandbox Webhook] Triggering processInbox()...');
        sb.trigger('processInbox');
        const inbox = sb.getTable('_Inbox');
        console.log('Inbox Status:');
        console.log(JSON.stringify(inbox, null, 2));
      } else {
        process.exit(1);
      }
      break;
    }

    case 'job': {
      const type = args[1];
      if (!type) {
        console.error('Error: job type required. Example: node tools/sandbox.mjs job auditMissingEmails');
        process.exit(1);
      }
      const params = parseJsonArg(args[2] && !args[2].startsWith('--') ? args[2] : null, {});
      const budgetMs = parseFlag('--budget', null);

      const sb = createSandbox();
      if (budgetMs !== null) {
        sb.injectExecutionBudget(Number(budgetMs));
      }

      console.log(`[Sandbox Job] Starting job "${type}"...`);
      const startRes = sb.api('jobs.start', { type, params });
      console.log('jobs.start Response:', JSON.stringify(startRes, null, 2));
      if (!startRes.ok) process.exit(1);

      const jobId = startRes.data.id;
      console.log(`[Sandbox Job] Executing runJobs() for jobId=${jobId}...`);
      sb.trigger('runJobs');

      const jobStatus = sb.api('jobs.get', { id: jobId });
      console.log('Final Job State:', JSON.stringify(jobStatus.data, null, 2));
      break;
    }

    case 'mcp': {
      const method = args[1];
      if (!method) {
        console.error('Error: MCP method required. Example: node tools/sandbox.mjs mcp tables.describe');
        process.exit(1);
      }
      const params = parseJsonArg(args[2] && !args[2].startsWith('--') ? args[2] : null, {});
      const role = parseFlag('--role', 'viewer');
      const key = parseFlag('--key', 'test-agent-api-key');

      const sb = createSandbox({
        secrets: {
          AGENT_API_KEY: key,
          AGENT_ROLE: role
        }
      });

      console.log(`[Sandbox MCP] Executing "${method}" with agent role="${role}"...`);
      const mcpRes = sb.mcp(method, params);
      console.log(JSON.stringify(mcpRes, null, 2));
      if (mcpRes.error) process.exit(1);
      break;
    }

    case 'migrate-check': {
      console.log('[Sandbox Migration] Running non-destructive schema migration check...');
      const sb = createSandbox({ setupDb: false });
      
      // Create initial Customers sheet with custom columns and formula
      const sheet = sb.state.spreadsheet.insertSheet('Customers');
      sheet.getRange(1, 1, 1, 6).setValues([['id', 'name', 'email', 'customScore', 'formulaCol', 'phone']]);
      sheet.getRange(2, 1, 1, 6).setValues([['c_legacy_1', 'Legacy User', 'leg@example.com', 'VIP-100', '=UPPER(B2)', '919876543210']]);

      console.log('Initial columns:', sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);

      // Run schema migration
      const res = sb.migrateSchemas();
      console.log('Migration Result:', JSON.stringify(res, null, 2));

      // Inspect preserved columns
      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      const hasCustom = headers.includes('customScore');
      const hasFormula = headers.includes('formulaCol');
      const formulaVal = sheet.getRange(2, headers.indexOf('formulaCol') + 1, 1, 1).getFormulas()[0][0];

      console.log('Headers after migration:', headers);
      console.log(`customScore column preserved: ${hasCustom}`);
      console.log(`formulaCol column preserved: ${hasFormula} (formula: "${formulaVal}")`);

      if (hasCustom && hasFormula && formulaVal.startsWith('=')) {
        console.log('✅ Schema migration check PASSED: All legacy data and formulas preserved.');
      } else {
        console.error('❌ Schema migration check FAILED.');
        process.exit(1);
      }
      break;
    }

    case 'run-suite': {
      console.log('[Sandbox Suite] Running production edge cases and chaos tests...\n');
      const testProc = spawn(process.execPath, ['--test', 'tests/production-edge-cases.test.mjs'], {
        stdio: 'inherit'
      });
      testProc.on('exit', (code) => {
        process.exit(code || 0);
      });
      break;
    }

    default:
      console.error(`Unknown command: "${command}"`);
      printHelp();
      process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal CLI Error:', err);
  process.exit(1);
});
