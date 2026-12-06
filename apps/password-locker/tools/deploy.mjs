#!/usr/bin/env node
// Pushes Password Locker to one deployment's Apps Script project with clasp, and optionally releases it live.
//
//   node apps/password-locker/tools/deploy.mjs <target>             # push src/ (the project's code; no live change)
//   node apps/password-locker/tools/deploy.mjs <target> --release   # push, then publish a new web-app version
//   node apps/password-locker/tools/deploy.mjs <target> --dry-run   # build only, keep .deploy/<target>/ to inspect
//
// Reads deployments/<target>.json ({ "scriptId", "spreadsheetId"?, "webAppDeploymentId"? }; git-ignored),
// copies src/ to .deploy/<target>/src/ with Deployment.gs filled in for that target, writes the
// .clasp.json next to it and runs `clasp push --force` there. src/ itself is never changed, and the
// build copy is deleted after a successful push.
// --release creates the web-app deployment on first use and records its ID in the target file; later
// releases point that same deployment at a new version, so the web-app URL never changes.
// Run the tests first. Pushing replaces every file in the target project.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ROOT, readTarget, deploymentSource } = require('./lib/deployment.js');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const release = args.includes('--release');
const name = args.filter((a) => !a.startsWith('--'))[0];

let target;
try {
  target = readTarget(name);
} catch (e) {
  console.error(e.message);
  process.exit(2);
}

const out = path.join(ROOT, '.deploy', target.name);
const outSrc = path.join(out, 'src');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(outSrc, { recursive: true });

const files = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => /\.(gs|html)$/.test(f) || f === 'appsscript.json').sort();
files.forEach((f) => {
  let text = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  if (f === 'Deployment.gs') text = deploymentSource(text, target);
  fs.writeFileSync(path.join(outSrc, f), text);
});
fs.writeFileSync(path.join(out, '.clasp.json'), JSON.stringify({ scriptId: target.scriptId, rootDir: 'src' }, null, 2) + '\n');

console.log('Target      ' + target.name + '  (' + path.relative(ROOT, target.file) + ')');
console.log('Script      https://script.google.com/home/projects/' + target.scriptId + '/edit');
console.log('Database    ' + (target.spreadsheetId
  ? 'https://docs.google.com/spreadsheets/d/' + target.spreadsheetId + '/edit (standalone script; menu via an open trigger)'
  : 'the spreadsheet the script is bound to'));
console.log('Files       ' + files.length + ': ' + files.join(', '));

if (dryRun) {
  console.log('Built in    ' + path.relative(ROOT, out) + '\n\nDry run: nothing pushed. Deployment.gs for this target:');
  console.log(fs.readFileSync(path.join(outSrc, 'Deployment.gs'), 'utf8').split('\n').filter((l) => /SPREADSHEET_ID/.test(l) && !/^\s*\*/.test(l)).join('\n'));
  process.exit(0);
}

// Every command is a constant string (npx is a .cmd file on Windows, which needs a shell).
function clasp(command, capture) {
  const res = spawnSync('npx --no-install @google/clasp ' + command, { cwd: out, shell: true, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (res.status !== 0) {
    if (capture) process.stderr.write(String(res.stdout || '') + String(res.stderr || ''));
    console.error('\nclasp ' + command.split(' ')[0] + ' failed (exit ' + res.status + '). Check `npx @google/clasp show-authorized-user` and that this account can edit the script.');
    process.exit(res.status || 1);
  }
  return String(res.stdout || '');
}

console.log('\nclasp push --force …');
clasp('push --force');

if (release) {
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const description = '"Password Locker release ' + stamp + '"';
  let deploymentId = target.webAppDeploymentId;
  if (deploymentId) {
    console.log('\nReleasing a new version on deployment ' + deploymentId + ' …');
    clasp('deploy --deploymentId ' + deploymentId + ' --description ' + description);
  } else {
    console.log('\nCreating the web-app deployment …');
    const output = clasp('deploy --description ' + description, true);
    process.stdout.write(output);
    const m = /(AKfyc[A-Za-z0-9_-]+)/.exec(output);
    if (!m) {
      console.error('Could not read the new deployment ID from clasp; add it to ' + path.relative(ROOT, target.file) + ' as webAppDeploymentId.');
      process.exit(1);
    }
    deploymentId = m[1];
    const saved = JSON.parse(fs.readFileSync(target.file, 'utf8'));
    saved.webAppDeploymentId = deploymentId;
    fs.writeFileSync(target.file, JSON.stringify(saved, null, 2) + '\n');
    console.log('Recorded webAppDeploymentId in ' + path.relative(ROOT, target.file));
  }
  console.log('\nLive web app: https://script.google.com/macros/s/' + deploymentId + '/exec');
}

fs.rmSync(out, { recursive: true, force: true });
console.log('\nDone. The build copy was removed.' + (release ? '' : ' Nothing is live until you release: add --release.'));
console.log('First time only: the script owner opens the web app (or runs autoSetup in the editor) once and approves the permissions;');
console.log('the first visit then sets up the database and makes the owner the first super admin.');
