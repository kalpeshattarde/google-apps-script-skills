#!/usr/bin/env node
/**
 * gas-cli.mjs — Unified Developer CLI for Google Apps Script Skills Kit.
 *
 * Usage:
 *   node tools/gas-cli.mjs <command> [options]
 *
 * Commands:
 *   init [blueprint] [target]  Scaffold a new clasp-ready app from a blueprint
 *   pages                      List all production pages and their access roles
 *   blueprints                 List all available blueprints with descriptions
 *   audit                      Run security scanner (SEC-001 to SEC-005)
 *   build                      Rebuild catalog, mockups, and standalone bundles
 *   test                       Run unit and integration test suites
 *   help                       Show this help message
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { BLUEPRINTS } from './lib/blueprints.mjs';
import { PAGE_SPECS } from './lib/pages.mjs';
import { planApp, writeApp } from './lib/create-app.mjs';

const [,, cmd, arg1, arg2] = process.argv;

function banner() {
  console.log(`
  ╔════════════════════════════════════════════════════════════╗
  ║    Google Apps Script Visual Skills & App Framework CLI    ║
  ╚════════════════════════════════════════════════════════════╝
`);
}

function showHelp() {
  banner();
  console.log(`  Usage: node tools/gas-cli.mjs <command> [options]

  Commands:
    init [blueprint] [target]   Scaffold a new app from blueprint (e.g. crm, helpdesk, hr)
    deploy [dir] [options]      Automated clasp deployment wizard to Google Apps Script
    pages                       List all production pages, mockups, and access roles
    blueprints                  List all available business app blueprints
    audit                       Run static security scanner (SEC-001 to SEC-005)
    build                       Rebuild catalog, mockups, and standalone bundle
    test                        Run test suite
    help                        Show this help message
`);
}

function runCmd(script, args = []) {
  const res = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' });
  return res.status;
}

switch (cmd) {
  case 'init': {
    banner();
    const bpId = arg1 || 'starter';
    const target = path.resolve(arg2 || `../${bpId}-app`);
    const bp = BLUEPRINTS.find(b => b.id === bpId);
    if (!bp) {
      console.error(`  ❌ Unknown blueprint "${bpId}". Available: ${BLUEPRINTS.map(b => b.id).join(', ')}\n`);
      process.exit(1);
    }
    console.log(`  🚀 Creating app from blueprint: ${bp.name} (${bp.id})`);
    console.log(`  📂 Target directory: ${target}\n`);
    try {
      const plan = planApp({ blueprint: bpId, to: target });
      writeApp(plan, target);
      console.log(`  ✅ App successfully created at ${target}!`);
      console.log(`  📄 Pages included: ${plan.specs.map(s => s.name).join(', ')}`);
      console.log(`  📊 Tables created: ${plan.tables.join(', ')}`);
      console.log(`\n  Next steps:\n    cd ${target}\n    clasp login && clasp push\n`);
    } catch (err) {
      console.error(`  ❌ Failed to create app: ${err.message}\n`);
      process.exit(1);
    }
    break;
  }

  case 'pages': {
    banner();
    console.log('  Available Production Pages in Kit:');
    console.log('  -------------------------------------------------------------');
    console.log('  ' + 'Page Name'.padEnd(16) + 'Min Role'.padEnd(12) + 'Section'.padEnd(16) + 'Mockup Path');
    console.log('  ' + '-'.repeat(70));
    PAGE_SPECS.forEach(p => {
      console.log('  ' + p.name.padEnd(16) + p.minRole.padEnd(12) + p.section.padEnd(16) + p.mockup);
    });
    console.log('\n  Total pages: ' + PAGE_SPECS.length + '\n');
    break;
  }

  case 'blueprints': {
    banner();
    console.log('  Available App Blueprints:');
    console.log('  -------------------------------------------------------------');
    BLUEPRINTS.forEach(b => {
      console.log(`  • ${b.name} (${b.id})`);
      console.log(`    ${b.summary}`);
      console.log(`    Pages: ${b.pages.join(', ')}\n`);
    });
    break;
  }

  case 'audit': {
    console.log('\n  🛡️  Running Security & Quality Scanner...');
    const code = runCmd('tools/security-scan.mjs', ['--check']);
    process.exit(code || 0);
  }

  case 'build': {
    console.log('\n  📦 Rebuilding Catalog, Standalone Mockups & Bundles...');
    runCmd('tools/build-catalog.mjs');
    runCmd('tools/build-standalone-mockups.mjs');
    runCmd('tools/build-standalone.mjs');
    console.log('  ✅ Rebuild complete.\n');
    break;
  }

  case 'deploy': {
    const deployArgs = process.argv.slice(3);
    const code = runCmd('tools/deploy-app.mjs', deployArgs);
    process.exit(code || 0);
  }

  case 'test': {
    console.log('\n  🧪 Running Test Suite...');
    const code = runCmd('tests/run-all.mjs');
    process.exit(code || 0);
  }

  case 'help':
  default:
    showHelp();
    break;
}

