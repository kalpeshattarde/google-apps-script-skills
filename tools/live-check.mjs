#!/usr/bin/env node
// Checks a real, deployed Apps Script web app from outside — after clasp push + a new version on
// the deployment — the way users, other websites and webhook providers reach it. Recipe 33.
//
//   node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec
//   node tools/live-check.mjs --url <…/exec> --page Customers --expect-public
//   node tools/live-check.mjs --url <…/exec> --post '{"event":"test"}' --query "source=test&key=<test key>"
//
// Only GET requests unless you pass --post (that runs doPost on the real deployment: use a test key
// and a payload your handlers ignore). Prints "key" values masked. Exit code 1 if a check fails.
import { checkDeployment } from './lib/live-check.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };

if (!value('url') || flag('help')) {
  console.log(`Check a deployed web app from outside (read-only GETs unless --post).

  node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec [options]

Options
  --page <Name>          also open ?page=<Name>
  --expect-public        fail (not just note) when the app requires Google sign-in or Google will not serve it to a
                         signed-out visitor — use for webhook receivers, public forms and apps everyone should open
  --post '<body>'        also POST this body (runs doPost for real) …
  --query "a=1&key=…"    … with these query parameters
  --content-type <type>  default application/json
  --timeout <seconds>    per request, default 30
  --allow-http           allow http:// (the local emulator, tools/gas-local.mjs)`);
  process.exit(value('url') ? 0 : 1);
}

try {
  const report = await checkDeployment({
    url: value('url'), page: value('page'), post: value('post'), query: value('query'), contentType: value('content-type'),
    expectPublic: flag('expect-public'), allowHttp: flag('allow-http'), timeoutMs: value('timeout') ? Number(value('timeout')) * 1000 : undefined
  });
  console.log('Live check of ' + report.url);
  const mark = { pass: '✓', fail: '✗', info: 'i' };
  for (const c of report.checks) console.log(`  ${mark[c.status]} ${c.name.padEnd(20)} ${c.detail}${c.ms !== undefined ? ` (${c.ms} ms)` : ''}`);
  console.log(report.ok ? 'No failures. This shows the deployment answers; it does not test every feature — click through /dev and the app itself.' : 'Some checks failed.');
  process.exit(report.ok ? 0 : 1);
} catch (err) {
  console.error('live-check: ' + err.message);
  process.exit(1);
}
