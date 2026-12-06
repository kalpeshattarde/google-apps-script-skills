// The one place that runs clasp against a real Apps Script project.
//
// It stages ONLY the pushable files of `dir` in a temporary folder with its own .clasp.json, so a stray .clasp.json
// elsewhere can never redirect a push, then runs:
//   clasp push --force                                     (replaces every file in the project: by design)
//   clasp update-deployment <deploymentId> --description … (new version on the same deployment = same URL)
// These are the commands this repository's earlier release scripts used (clasp 3.x; `update-deployment` is also
// available as `redeploy`). Without a deployment ID it pushes only: the first web-app deployment is created by a person.
//
// Every run returns a log record (IDs masked, clasp output scrubbed) that the caller saves as the deployment log.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DEPLOYMENT_ID_RE, LABEL_RE, SCRIPT_ID_RE, fail, mask, pushableFiles, scrub } from './common.mjs';

/** How to start clasp: CLASP_BIN may be a JSON argv array (tests use a fake), otherwise `clasp` from PATH. */
export function claspCommand(env = process.env) {
  if (env.CLASP_BIN) {
    if (env.CLASP_BIN.trim().startsWith('[')) return { argv: JSON.parse(env.CLASP_BIN), shell: false };
    return { argv: [env.CLASP_BIN], shell: process.platform === 'win32' };
  }
  // On Windows clasp is a .cmd shim, which Node can only start through a shell. Every argument is validated below.
  return { argv: ['clasp'], shell: process.platform === 'win32' };
}

function runClasp(cmd, args, cwd) {
  const argv = [...cmd.argv.slice(1), ...args];
  const res = cmd.shell
    ? spawnSync([cmd.argv[0], ...argv.map((a) => (/^[A-Za-z0-9_.:\/=-]+$/.test(a) ? a : `"${a}"`))].join(' '), { cwd, shell: true, encoding: 'utf8' })
    : spawnSync(cmd.argv[0], argv, { cwd, encoding: 'utf8' });
  if (res.error) return { status: 127, output: String(res.error.message) };
  return { status: res.status, output: String(res.stdout || '') + String(res.stderr || '') };
}

/**
 * deploy({ dir, scriptId, deploymentId?, label, env, dryRun?, auth?, user?, claspCmd?, extra? }) → log record.
 * `extra` is merged into the log (app, version, client_id, commit, …). Throws a ToolError on invalid input;
 * returns result "failed" (never throws) when clasp itself fails, so the caller can still save the log.
 */
export function deploy(opts) {
  const { dir, scriptId, deploymentId, label, env, dryRun = false, auth, user, extra = {} } = opts;
  if (!SCRIPT_ID_RE.test(scriptId || '')) fail(`no valid Script ID for ${env}: set SCRIPT_ID (CI: the GitHub secret) or use --target deployments/${env}.json`);
  if (deploymentId && !DEPLOYMENT_ID_RE.test(deploymentId)) fail('DEPLOYMENT_ID is not a web-app deployment ID (it starts with AKfyc)');
  if (!LABEL_RE.test(label || '')) fail(`deployment label ${JSON.stringify(label)} has characters clasp can't be given safely`);
  if (auth && !/^[A-Za-z0-9 _.:\\\/-]+$/.test(auth)) fail('--auth path has unsupported characters');
  if (user && !/^[A-Za-z0-9_-]{1,40}$/.test(user)) fail('--user must be a short name (letters, digits, - and _)');
  const files = pushableFiles(dir);
  if (!files.includes('appsscript.json')) fail(`${dir} has no appsscript.json: nothing deployable there`);

  const log = {
    tool: 'akhq-deploy/1',
    env,
    label,
    ...extra,
    script: mask(scriptId),
    deployment: deploymentId ? mask(deploymentId) : null,
    files: files.length,
    actor: process.env.GITHUB_ACTOR || os.userInfo().username,
    run: process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    result: 'running',
    steps: [],
  };

  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'akhq-deploy-'));
  try {
    for (const f of files) {
      fs.mkdirSync(path.dirname(path.join(stage, f)), { recursive: true });
      fs.copyFileSync(path.join(dir, f), path.join(stage, f));
    }
    fs.writeFileSync(path.join(stage, '.clasp.json'), JSON.stringify({ scriptId, rootDir: '.' }, null, 2) + '\n');
    const global = [...(auth ? ['--auth', auth] : []), ...(user ? ['--user', user] : [])];
    const plan = [['push', '--force']];
    if (deploymentId) plan.push(['update-deployment', deploymentId, '--description', label]);
    const cmd = opts.claspCmd || claspCommand();
    for (const args of plan) {
      const shown = 'clasp ' + [...global, ...args].map((a) => (a === deploymentId ? mask(a) : a)).join(' ');
      if (dryRun) {
        log.steps.push({ command: shown, status: 'skipped (dry run)' });
        continue;
      }
      const r = runClasp(cmd, [...global, ...args], stage);
      log.steps.push({ command: shown, exitCode: r.status, output: scrub(r.output).trim().split('\n').slice(-8).join('\n') });
      if (r.status !== 0) {
        log.result = 'failed';
        log.hint = 'Check the account (clasp show-authorized-user), that it can edit this project, and that the Apps Script API is on at https://script.google.com/home/usersettings';
        break;
      }
    }
    if (log.result === 'running') log.result = dryRun ? 'dry-run' : deploymentId ? 'success' : 'pushed-only';
    if (log.result === 'pushed-only') log.note = 'Code pushed. No web-app deployment ID was given, so no new version is live yet.';
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
    log.finishedAt = new Date().toISOString();
  }
  return log;
}

/** A deployment log as Markdown (for $GITHUB_STEP_SUMMARY and the console). */
export function summarize(log) {
  const icon = { success: '✅', 'pushed-only': '🟡', 'dry-run': '🔍', failed: '❌' }[log.result] || '•';
  const rows = [
    ['Result', `${icon} ${log.result}`],
    ['Environment', log.env],
    ['Label', log.label],
    ...['client_id', 'app', 'version', 'commit'].filter((k) => log[k]).map((k) => [k, String(log[k])]),
    ['Script', log.script],
    ['Deployment', log.deployment || '(none)'],
    ['Files pushed', String(log.files)],
    ['By', log.actor],
    ['Started / finished', `${log.startedAt} / ${log.finishedAt}`],
  ];
  const lines = ['### Deployment log', '', '| | |', '|---|---|', ...rows.map(([k, v]) => `| ${k} | ${String(v).replace(/\|/g, '\\|')} |`), ''];
  for (const s of log.steps) lines.push(`- \`${s.command}\`: ${s.status || 'exit ' + s.exitCode}`);
  if (log.note) lines.push('', log.note);
  if (log.hint) lines.push('', '**Hint:** ' + log.hint);
  return lines.join('\n') + '\n';
}
