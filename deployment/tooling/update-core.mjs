#!/usr/bin/env node
// Installs a released version of the app into this client repository. This is how a client gets an update:
// selectively, one client at a time, through a pull request that a person reviews.
//
//   node tooling/update-core.mjs --package <app>-v<version>.package.json [--report update-report.md] [--allow-downgrade]
//
// It replaces core/, tooling/ and the template workflows in .github/workflows/ with the package's copies, and
// updates core_version in project.config.json. It never touches custom/, the docs, RELEASE_APPROVAL.json or
// ACCESS_REGISTER.json. It refuses when core/ was edited by hand (that work would be lost).
// The report lists changed files, new or removed Google permissions (scopes) and customisations to review.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compareVersions, fail, parseArgs, readJson, runCli, writeJson, writeText } from './lib/common.mjs';
import { coreLock, readPackage } from './lib/package.mjs';
import { FILES, checkCore } from './lib/project.mjs';
import { planBuild, readOverrides } from './lib/build.mjs';

export function installPackage(root, pkg, { allowDowngrade = false, fresh = false } = {}) {
  const cfgFile = path.join(root, FILES.config);
  const cfg = readJson(cfgFile, FILES.config);
  if (cfg.application !== pkg.app) fail(`this repository is for ${cfg.application}; the package is ${pkg.app}`);
  let before = null;
  if (!fresh) {
    const core = checkCore(root);
    if (core.errors.length) fail('core/ does not match the installed release, so updating would lose those changes:\n  - ' + core.errors.join('\n  - ') + '\nMove the changes to custom/ first (custom/README.md).');
    before = core.lock;
    const cmp = compareVersions(pkg.version, before.version);
    if (cmp === 0) fail(`already on ${pkg.app} ${pkg.version}`);
    if (cmp < 0 && !allowDowngrade) fail(`${pkg.version} is older than the installed ${before.version}. To roll back on purpose, add --allow-downgrade`);
  }

  const oldFiles = new Map(((before && before.files) || []).map((f) => [f.path, f.sha256]));
  const newFiles = new Map(pkg.files.map((f) => [f.path, f.sha256]));
  const diff = {
    added: [...newFiles.keys()].filter((p) => !oldFiles.has(p)),
    removed: [...oldFiles.keys()].filter((p) => !newFiles.has(p)),
    changed: [...newFiles.keys()].filter((p) => oldFiles.has(p) && oldFiles.get(p) !== newFiles.get(p)),
  };
  const oldScopes = new Set((before && before.scopes) || []);
  const newScopes = new Set(pkg.scopes || []);
  const scopes = { added: [...newScopes].filter((s) => !oldScopes.has(s)), removed: [...oldScopes].filter((s) => !newScopes.has(s)) };

  // Replace core/ and tooling/ completely; refresh the template workflows.
  fs.rmSync(path.join(root, 'core'), { recursive: true, force: true });
  for (const f of pkg.files) writeText(path.join(root, FILES.coreSrc, f.path), f.content);
  writeJson(path.join(root, FILES.lock), coreLock(pkg));
  if ((pkg.tooling || []).length) {
    fs.rmSync(path.join(root, 'tooling'), { recursive: true, force: true });
    for (const f of pkg.tooling) writeText(path.join(root, 'tooling', f.path), f.content);
  }
  for (const f of pkg.workflows || []) writeText(path.join(root, '.github', 'workflows', f.path), f.content);
  cfg.core_version = pkg.version;
  writeJson(cfgFile, cfg);

  const overrides = Object.keys(readOverrides(root).overrides || {});
  const review = overrides.filter((p) => diff.changed.includes(p) || diff.removed.includes(p));
  const plan = planBuild(root);
  return { from: before && before.version, to: pkg.version, diff, scopes, review, buildErrors: plan.errors, workflows: (pkg.workflows || []).map((f) => f.path) };
}

export function reportMarkdown(r, pkg) {
  const list = (xs) => (xs.length ? xs.map((x) => `- \`${x}\``).join('\n') : '- none');
  return [
    `## Update ${pkg.app} ${r.from || '(new)'} → ${r.to}`,
    '',
    `Release \`${pkg.tag}\`, built from commit \`${pkg.commit.slice(0, 12)}\` on ${pkg.createdAt}.`,
    '',
    '### Google permissions (OAuth scopes)',
    r.scopes.added.length ? `**New permissions: the client must approve these before production.**\n${list(r.scopes.added)}` : 'No new permissions.',
    r.scopes.removed.length ? `\nNo longer needed:\n${list(r.scopes.removed)}` : '',
    '',
    '### Core files',
    `Added:\n${list(r.diff.added)}\n\nChanged:\n${list(r.diff.changed)}\n\nRemoved:\n${list(r.diff.removed)}`,
    '',
    '### Client customisations to review',
    r.review.length ? `These are overridden in custom/ and changed in core. The build stops until each is reviewed and accepted:\n${list(r.review)}` : 'None affected.',
    '',
    `### Build check\n${r.buildErrors.length ? r.buildErrors.map((e) => '- ✖ ' + e).join('\n') : '- ✅ builds cleanly'}`,
    '',
    '### Before production',
    '- [ ] Check workflow green on this pull request',
    '- [ ] Deployed to TEST and checked by AKcelerateHQ',
    '- [ ] Client tested on TEST and approved in writing',
    '- [ ] RELEASE_APPROVAL.json updated to this version (in this pull request or a later one)',
    '',
  ].join('\n');
}

export async function main(argv) {
  const a = parseArgs(argv, { root: 'string', package: 'string', report: 'string', 'allow-downgrade': 'boolean' });
  if (!a.package) fail('name the release package: --package <app>-v<version>.package.json (download it from the GitHub Release)');
  const root = path.resolve(a.root || '.');
  const pkg = readPackage(path.resolve(a.package));
  const r = installPackage(root, pkg, { allowDowngrade: !!a['allow-downgrade'] });
  const md = reportMarkdown(r, pkg);
  if (a.report) writeText(path.resolve(a.report), md);
  console.log(md);
  console.log(r.buildErrors.length ? 'Installed, but the build needs attention (above). Fix it before opening the pull request.' : 'Installed. Next: commit on a new branch and open a pull request (paste the report above into it).');
  return r.buildErrors.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
