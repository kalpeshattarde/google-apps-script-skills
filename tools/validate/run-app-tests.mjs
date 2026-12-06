#!/usr/bin/env node
// Runs each app's own test suite, as declared in deployment/manifests/apps.json (tests.run), from the app's folder.
// These are Local tests on in-memory Google fakes (plus headless-Chrome tests where an app has them): they are not
// proof that a deployment works.
//
//   node tools/validate/run-app-tests.mjs                          # every enabled app
//   node tools/validate/run-app-tests.mjs --app sales-crm --app password-locker
//   node tools/validate/run-app-tests.mjs --changed-since origin/develop   # only apps the diff affects
//
// Apps without tests are listed as NO TESTS, never as passing. Exit 1 if any suite fails or cannot run.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { PATHS, REPO_ROOT, readJson } from './lib/core.mjs';
import { affectedApps } from './lib/schema.mjs';
import { changedFiles } from './changed-apps.mjs';

function summary(output) {
  // node:test ends with "ℹ tests N", "ℹ pass N", … lines; take the last of each so a test name can't be misread.
  const n = (k) => {
    const all = [...output.matchAll(new RegExp('^[^\\w\\n]*' + k + ' (\\d+)\\s*$', 'gm'))];
    return all.length ? Number(all[all.length - 1][1]) : null;
  };
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), skipped: n('skipped'), todo: n('todo') };
}

export function main(argv, log = console.log) {
  const args = [...argv];
  const apps = [];
  let since;
  let root = REPO_ROOT;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--app') apps.push(args[++i]);
    else if (args[i] === '--changed-since') since = args[++i];
    else if (args[i] === '--root') root = path.resolve(args[++i]);
    else {
      log('Unknown argument: ' + args[i]);
      return 2;
    }
  }
  const mf = readJson(root, PATHS.manifest);
  if (!mf.value) {
    log(`Cannot read ${PATHS.manifest}: ${mf.error || 'missing'}`);
    return 2;
  }
  const manifest = mf.value;
  let ids = Object.keys(manifest.apps).filter((id) => manifest.apps[id].enabled);
  const unknown = apps.filter((a) => !manifest.apps[a]);
  if (unknown.length) {
    log('Not in the manifest: ' + unknown.join(', '));
    return 2;
  }
  if (apps.length) ids = ids.filter((id) => apps.includes(id));
  if (since) {
    const files = changedFiles(root, since, 'HEAD');
    const hit = affectedApps(manifest, files);
    ids = ids.filter((id) => hit.apps.includes(id));
    log(`Changed since ${since}: ${files.length} file(s) → ${ids.length ? ids.join(', ') : 'no app affected'}`);
    if (!ids.length) return 0;
  }

  const rows = [];
  let failed = false;
  for (const id of ids) {
    const a = manifest.apps[id];
    if (!a.tests || !Array.isArray(a.tests.run)) {
      rows.push({ id, result: 'NO TESTS', note: (a.tests && a.tests.none) || 'not declared' });
      continue;
    }
    const cwd = path.join(root, a.path);
    const started = Date.now();
    log(`\n▶ ${id}: ${a.tests.run.join(' ')}  (in ${a.path})`);
    const res = spawnSync(process.execPath, a.tests.run.slice(1), { cwd, encoding: 'utf8', timeout: 15 * 60 * 1000, maxBuffer: 1 << 28 });
    const out = String(res.stdout || '') + String(res.stderr || '');
    const s = summary(out);
    const secs = ((Date.now() - started) / 1000).toFixed(1) + 's';
    if (res.error || res.status !== 0 || s.tests === null) {
      failed = true;
      log(out.split('\n').slice(-60).join('\n'));
      rows.push({ id, ...s, secs, result: res.error ? 'ERROR' : 'FAIL', note: res.error ? res.error.message : `exit ${res.status}` });
    } else {
      rows.push({ id, ...s, secs, result: s.fail ? 'FAIL' : 'PASS', note: s.skipped ? `${s.skipped} skipped` : '' });
      if (s.fail) failed = true;
    }
  }

  const w = Math.max(5, ...rows.map((r) => r.id.length)) + 2;
  const pad = (v, n) => String(v === null || v === undefined ? '-' : v).padEnd(n);
  log('\n' + pad('App', w) + 'Result     Tests  Pass  Fail  Skip  Time    Note');
  for (const r of rows) log(`${pad(r.id, w)}${pad(r.result, 11)}${pad(r.tests, 7)}${pad(r.pass, 6)}${pad(r.fail, 6)}${pad(r.skipped, 6)}${pad(r.secs, 8)}${r.note || ''}`);
  const total = rows.reduce((t, r) => ({ tests: t.tests + (r.tests || 0), pass: t.pass + (r.pass || 0), fail: t.fail + (r.fail || 0), skipped: t.skipped + (r.skipped || 0) }), { tests: 0, pass: 0, fail: 0, skipped: 0 });
  log(`\n${rows.length} app(s): ${total.pass}/${total.tests} tests passed, ${total.fail} failed, ${total.skipped} skipped. Kind: Local (in-memory fakes); not Live.`);
  return failed ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = main(process.argv.slice(2));
}
