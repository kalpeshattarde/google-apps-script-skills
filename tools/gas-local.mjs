#!/usr/bin/env node
// Local deployment emulator for an Apps Script project (clasp layout: src/appsscript.json).
// Runs the code on the kit's in-memory Google service fakes and answers like a deployment:
// web app /exec and /dev URLs, google.script.run, webhooks (doPost) with Google's one-time
// redirect, the Execution API (scripts.run), triggers, versions and deployments. Recipe 33.
//
//   node tools/gas-local.mjs serve --project ../my-app            dashboard at http://127.0.0.1:8484/__gas/
//   node tools/gas-local.mjs deploy --project ../my-app --description "v1"
//   node tools/gas-local.mjs deploy --project ../my-app --deployment <id> --description "v2"   same /exec URL
//   node tools/gas-local.mjs deployments --project ../my-app
//   node tools/gas-local.mjs run setupDatabase --project ../my-app
//
// It is an emulator, not Google: it never contacts Google, sends mail or calls other services, and a
// passing run here does not prove a real deployment works (VALIDATION-REPORT.md: "Not verified").
import path from 'node:path';
import { LocalProject, createLocalServer } from './lib/gas-local.mjs';

const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith('--') ? args[0] : '';
const flag = (name) => args.includes('--' + name);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };

if (!cmd || flag('help')) {
  console.log(`Local Apps Script deployment emulator (models documented behaviour on in-memory fakes).

  node tools/gas-local.mjs serve        [--project <folder>] [--port 8484] [--clock] [options]
  node tools/gas-local.mjs deploy       [--project <folder>] [--description "…"] [--deployment <id>]
  node tools/gas-local.mjs deployments  [--project <folder>]
  node tools/gas-local.mjs run <function> [--project <folder>] [--args '[…]']

Options
  --project <folder>   clasp project folder (default: current folder)
  --owner <email>      the script owner (default owner@example.com); same-domain users count as "your domain"
  --editors a@x,b@x    who besides the owner may open /dev
  --time-limit <sec>   execution time limit (default 360, Apps Script's 6 minutes)
  --clock              fire time-driven triggers when due (checked every 10 s)
  --fresh              ignore saved emulator data (.gas-local/state.json) this time
  --no-badge           don't mark served pages as emulator output`);
  process.exit(cmd ? 0 : 1);
}

try {
  const project = new LocalProject(value('project') || '.', {
    owner: value('owner'),
    editors: value('editors') ? value('editors').split(',').map(s => s.trim()).filter(Boolean) : [],
    timeLimitMs: value('time-limit') ? Number(value('time-limit')) * 1000 : undefined,
    badge: !flag('no-badge'),
    fresh: flag('fresh')
  });

  if (cmd === 'deploy') {
    const { version, deployment } = project.deploy({ description: value('description') || '', deploymentId: value('deployment') });
    console.log(`Version ${version} → deployment ${deployment.id}${value('deployment') ? ' (updated: same /exec URL)' : ' (new)'}\n  web app:       /macros/s/${deployment.id}/exec\n  Execution API: POST /v1/scripts/${deployment.id}:run`);
  } else if (cmd === 'deployments') {
    const m = project.meta;
    console.log(`Script ${m.scriptId}\n  /dev (saved code): /macros/s/${m.head}/dev`);
    if (!m.deployments.length) console.log('  No deployments yet: node tools/gas-local.mjs deploy');
    for (const d of m.deployments) console.log(`  ${d.id}  v${d.version}  ${d.description || ''}  (updated ${d.updated})`);
  } else if (cmd === 'run') {
    const fn = args[1];
    if (!fn || fn.startsWith('--')) throw new Error('Name the function: node tools/gas-local.mjs run setupDatabase');
    const fnArgs = value('args') ? JSON.parse(value('args')) : [];
    const result = project.runFunction(fn, fnArgs);
    const exec = project.executions[0];
    for (const l of exec.logs) console.log(`[${l.level}] ${l.line}`);
    console.log(JSON.stringify(result, null, 2));
  } else if (cmd === 'serve') {
    const port = Number(value('port') || 8484);
    const setup = project.firstRun();
    const server = createLocalServer(project);
    server.listen(port, '127.0.0.1', () => {
      const base = 'http://127.0.0.1:' + server.address().port;
      project.baseUrl = base;
      const m = project.meta;
      console.log(`Local Apps Script emulator — models documented behaviour; not Google's servers.
  Project:    ${project.dir}  (code: ${path.relative(project.dir, project.src) || '.'})
  Dashboard:  ${base}/__gas/
  /dev:       ${base}/macros/s/${m.head}/dev      (saved code, owner and editors)`);
      for (const d of m.deployments) console.log(`  /exec v${d.version}: ${base}/macros/s/${d.id}/exec`);
      if (!m.deployments.length) console.log('  No deployment yet — create one on the dashboard or: node tools/gas-local.mjs deploy --project ' + (value('project') || '.'));
      if (setup !== null) console.log('  First start: ran setupDatabase() as ' + project.owner);
      if (flag('clock')) console.log('  Clock on: time-driven triggers fire when due.');
      console.log('Stop with Ctrl+C.');
    });
    if (flag('clock')) setInterval(() => project.tick(), 10000).unref();
  } else {
    throw new Error('Unknown command ' + cmd + ' (serve, deploy, deployments, run)');
  }
} catch (err) {
  console.error('gas-local: ' + err.message);
  process.exit(1);
}
