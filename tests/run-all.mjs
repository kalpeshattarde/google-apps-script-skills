#!/usr/bin/env node
// Runs every local check in one go:
//   node tests/run-all.mjs             unit (fakes) + integrations + static + headless browser
//   node tests/run-all.mjs --external  also checks that the official doc URLs respond (network)
//
// Needs Node 22+. Browser tests need Chrome or Edge (BROWSER=/path/to/chrome to override);
// without one they are reported as skipped, not passed. Nothing here needs a Google account.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBrowser } from './lib/cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) { console.error(`Node ${process.versions.node}: need 22+ (global WebSocket, node:test glob support).`); process.exit(1); }

console.log(`Node ${process.versions.node} · browser: ${findBrowser() || 'none (browser tests will be skipped)'}\n`);
const steps = [
  ['Unit, integration, OpenWA, module, accounts, planner, project prompt, membership app, reports, looker connector, playbook, skill snippets, edge cases, edge workers, skill installer, deployment emulator, static, browser, page and sharable template tests', ['--test', '--test-reporter=spec', 'tests/backend.test.mjs', 'tests/integrations.test.mjs', 'tests/openwa.test.mjs', 'tests/modules.test.mjs', 'tests/accounts.test.mjs', 'tests/create-app.test.mjs', 'tests/planner.test.mjs', 'tests/brief.test.mjs', 'tests/membership-app.test.mjs', 'tests/reports.test.mjs', 'tests/looker.test.mjs', 'tests/studio.test.mjs', 'tests/studio-starters.test.mjs', 'tests/legacy-migration.test.mjs', 'tests/sheet-intake.test.mjs','tests/chat.test.mjs', 'tests/link-previews.test.mjs', 'tests/sheets.test.mjs', 'tests/diagnostics.test.mjs', 'tests/playbook.test.mjs', 'tests/skill-snippets.test.mjs', 'tests/production-edge-cases.test.mjs', 'tests/edge.test.mjs', 'tests/install-skills.test.mjs', 'tests/gas-local.test.mjs', 'tests/sharable-templates.test.mjs', 'tests/sharable-apps-behaviour.test.mjs', 'tests/static.test.mjs', 'tests/browser.test.mjs', 'tests/pages.test.mjs', 'tests/page-check.test.mjs']]
];
steps[0][1].push('tests/skills-catalog.test.mjs', 'tests/understand-project.test.mjs', 'tests/quote-cash.test.mjs', 'tests/theme-options.test.mjs');
if (process.argv.includes('--external')) steps.push(['Official documentation links (network)', ['tests/external-links.mjs']]);

let failed = 0;
for (const [label, args] of steps) {
  console.log(`=== ${label}`);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) { failed++; console.log(`--- ${label}: FAILED (exit ${r.status})\n`); }
  else console.log(`--- ${label}: ok\n`);
}
console.log(failed ? `${failed} step(s) failed.` : 'All steps passed.');
process.exit(failed ? 1 : 0);
