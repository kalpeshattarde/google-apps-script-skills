#!/usr/bin/env node
// Builds the release package of ONE app: the file a client repository installs (tooling/update-core.mjs).
//
//   node deployment/scripts/package-app.mjs --app sales-crm --dry-run       # check only: version, files, distributable?
//   node deployment/scripts/package-app.mjs --app sales-crm                 # write dist/releases/sales-crm-v0.4.0.package.json
//   node deployment/scripts/package-app.mjs --app sales-crm --require-new-tag --github-output "$GITHUB_OUTPUT"
//                                                                          # what release-app.yml runs
//
// The package records the exact commit. It refuses an app folder with uncommitted changes (unless --allow-dirty,
// for local experiments: the package is then marked dirty and must never be given to a client), prototypes and
// retired apps (not for sale), and, with --require-new-tag, a version that already has a release tag.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PACKAGE_FORMAT, allFiles, fail, parseArgs, pushableFiles, runCli, sha256, writeText } from '../tooling/lib/common.mjs';
import { entry, scopesOf } from '../tooling/lib/package.mjs';
import { VENDORED_FROM_MASTER } from '../tooling/lib/scan.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const NOT_DISTRIBUTABLE = { prototype: 'a prototype (not for sale)', retired: 'retired' };

const git = (root, args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

export function buildPackage({ root = REPO_ROOT, appId, allowDirty = false, requireNewTag = false, now = new Date() }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'deployment/manifests/apps.json'), 'utf8'));
  const app = manifest.apps && manifest.apps[appId];
  if (!app) fail(`unknown app "${appId}". Apps: ${Object.keys(manifest.apps || {}).join(', ')}`);
  if (!app.enabled) fail(`${appId} is disabled in the manifest`);
  const problems = [];
  if (NOT_DISTRIBUTABLE[app.status]) problems.push(`${appId} is ${NOT_DISTRIBUTABLE[app.status]}, so it can't be released to clients`);
  if (app.layout === 'standard') {
    const cfg = JSON.parse(fs.readFileSync(path.join(root, app.path, 'app.config.json'), 'utf8'));
    if (cfg.version !== app.version) problems.push(`app.config.json says ${cfg.version} but the manifest says ${app.version}`);
  }
  const tag = `${appId}-v${app.version}`;
  const head = git(root, ['rev-parse', 'HEAD']);
  if (head.status !== 0) fail('not a git checkout: a release must record its commit');
  const commit = head.stdout.trim();
  const dirty = git(root, ['status', '--porcelain', '--', app.path]).stdout.trim() !== '';
  if (dirty && !allowDirty) problems.push(`${app.path}/ has uncommitted changes: commit them first (a release must match a commit)`);
  if (requireNewTag && git(root, ['rev-parse', '-q', '--verify', `refs/tags/${tag}`]).status === 0) problems.push(`${tag} is already released. Raise "version" in the manifest${app.layout === 'standard' ? ' and app.config.json' : ''} first`);

  const srcDir = path.join(root, app.path, app.srcDir);
  const files = pushableFiles(srcDir).map((p) => entry(p, fs.readFileSync(path.join(srcDir, p), 'utf8')));
  if (!files.some((f) => f.path === 'appsscript.json')) problems.push(`${app.path}/${app.srcDir}/appsscript.json is missing`);
  const toolingDir = path.join(root, 'deployment/tooling');
  const tooling = allFiles(toolingDir).map((p) => entry(p, fs.readFileSync(path.join(toolingDir, p), 'utf8')));
  for (const [to, from] of Object.entries(VENDORED_FROM_MASTER)) tooling.push(entry(to, fs.readFileSync(path.join(root, from), 'utf8')));
  const wfDir = path.join(root, 'clients/client-template/.github/workflows');
  const workflows = allFiles(wfDir).map((p) => entry(p, fs.readFileSync(path.join(wfDir, p), 'utf8')));

  const manifestFile = files.find((f) => f.path === 'appsscript.json');
  const pkg = {
    $comment: 'AKcelerateHQ release package. Install it in a client repository with: node tooling/update-core.mjs --package <this file>. Do not edit: every file is checked against its SHA-256.',
    format: PACKAGE_FORMAT,
    app: appId,
    name: app.name,
    version: app.version,
    tag,
    commit,
    dirty,
    createdAt: now.toISOString(),
    scopes: manifestFile ? scopesOf(manifestFile.content) : [],
    deployTool: app.deployTool || null,
    files,
    tooling: tooling.sort((a, b) => a.path.localeCompare(b.path)),
    workflows,
  };
  return { pkg, problems, app };
}

export function releaseNotes(pkg, packageSha) {
  return [
    `**${pkg.name} ${pkg.version}** (\`${pkg.app}\`), built from commit \`${pkg.commit}\`.`,
    '',
    `- Release package: \`${pkg.tag}.package.json\` (SHA-256 \`${packageSha}\`), ${pkg.files.length} Apps Script file(s).`,
    `- Google permissions (OAuth scopes): ${pkg.scopes.length ? pkg.scopes.map((s) => '`' + s.replace('https://www.googleapis.com/auth/', '') + '`').join(', ') : 'not declared (Apps Script infers them)'}.`,
    pkg.deployTool ? `- Deploys with its own tool (\`${pkg.deployTool}\`), not the generic client tooling.` : '- Deployable with the client tooling.',
    '',
    'Nothing is deployed by this release. Each client is updated on purpose: in the client repository, run `node tooling/update-core.mjs --package <file>`, open a pull request, deploy to TEST, get written approval, then deploy to production (docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md).',
    '',
  ].join('\n');
}

export async function main(argv) {
  const a = parseArgs(argv, { app: 'string', out: 'string', 'dry-run': 'boolean', 'allow-dirty': 'boolean', 'require-new-tag': 'boolean', 'github-output': 'string', root: 'string' });
  if (!a.app) fail('name the app: --app <id> (see deployment/manifests/apps.json)');
  const root = path.resolve(a.root || REPO_ROOT);
  const { pkg, problems } = buildPackage({ root, appId: a.app, allowDirty: !!a['allow-dirty'], requireNewTag: !!a['require-new-tag'] });
  console.log(`${pkg.tag} · commit ${pkg.commit.slice(0, 12)}${pkg.dirty ? ' (DIRTY: local experiment only)' : ''} · ${pkg.files.length} file(s) · ${pkg.scopes.length} scope(s) · ${pkg.tooling.length} tooling file(s)`);
  if (a['dry-run']) {
    for (const p of problems) console.log('  ⚠ not releasable: ' + p);
    console.log(problems.length ? 'Dry run: this app can not be released as it stands (see above).' : 'Dry run: releasable. Nothing was written.');
    return 0;
  }
  if (problems.length) fail(problems.join('\n  '));
  const out = path.resolve(root, a.out || 'dist/releases');
  const file = path.join(out, `${pkg.tag}.package.json`);
  const text = JSON.stringify(pkg, null, 2) + '\n';
  writeText(file, text);
  const notes = path.join(out, `${pkg.tag}.notes.md`);
  writeText(notes, releaseNotes(pkg, sha256(text)));
  console.log(`Wrote ${path.relative(root, file)} and ${path.relative(root, notes)}`);
  if (a['github-output']) fs.appendFileSync(a['github-output'], `tag=${pkg.tag}\nversion=${pkg.version}\nfile=${file}\nnotes=${notes}\n`);
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
