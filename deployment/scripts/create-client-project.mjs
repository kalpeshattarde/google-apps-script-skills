#!/usr/bin/env node
// Creates a new client project folder (the future client repository) from clients/client-template/ and a release
// package. It only writes files on this PC: it does not create a GitHub repository, invite anyone, or touch Google.
//
//   node deployment/scripts/create-client-project.mjs \
//     --package dist/releases/sales-crm-v0.4.0.package.json \
//     --client-id CLIENT-001 --client-name "Example Traders" --plan middle \
//     --out ../client-projects/client-001-sales-crm \
//     [--repo-owner akceleratehq --repo-name client-001-sales-crm] [--maintenance yes|no]
//
// Refuses to write inside the master repository or into a folder that already has files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CLIENT_ID_RE, PLANS, allFiles, fail, isInside, parseArgs, readJson, runCli, writeJson } from '../tooling/lib/common.mjs';
import { readPackage } from '../tooling/lib/package.mjs';
import { validateProjectConfig } from '../tooling/lib/project.mjs';
import { installPackage } from '../tooling/update-core.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TEMPLATE = 'clients/client-template';
/** Template files that are not copied as they are. */
const SKIP = new Set(['PROJECT_CONFIG.example.json']);

export function createClientProject({ root = REPO_ROOT, packageFile, clientId, clientName, plan, out, repoOwner = '', repoName = '', maintenance = true, today = new Date().toISOString().slice(0, 10) }) {
  if (!CLIENT_ID_RE.test(clientId || '')) fail('--client-id must look like CLIENT-001');
  if (!clientName || !clientName.trim()) fail('--client-name is required (the company name)');
  if (!PLANS.includes(plan)) fail(`--plan must be one of: ${PLANS.join(', ')}`);
  if (!out) fail('--out <folder> is required (outside this repository, e.g. ../client-projects/client-001-sales-crm)');
  const dest = path.resolve(out);
  if (isInside(root, dest)) fail('client projects never live inside the master repository: choose a folder outside it (e.g. ../client-projects/...)');
  if (fs.existsSync(dest) && fs.readdirSync(dest).length) fail(`${dest} already has files: refusing to write over them`);
  const pkg = readPackage(path.resolve(packageFile));
  if (pkg.dirty) fail('that package was built from uncommitted changes (--allow-dirty): build a real release first');

  const tpl = path.join(root, TEMPLATE);
  for (const rel of allFiles(tpl)) {
    if (SKIP.has(rel)) continue;
    fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true });
    fs.copyFileSync(path.join(tpl, rel), path.join(dest, rel));
  }
  const cfg = readJson(path.join(tpl, 'PROJECT_CONFIG.example.json'), 'PROJECT_CONFIG.example.json');
  Object.assign(cfg, { client_id: clientId, client_name: clientName.trim(), application: pkg.app, plan, repository_owner: repoOwner, repository_name: repoName, core_version: '' });
  cfg.maintenance = { agreed: !!maintenance, ends_on: null };
  writeJson(path.join(dest, 'project.config.json'), cfg);

  // The template's access register lists the standard grants as "requested": date them today. It is the onboarding
  // checklist: each item becomes "active" when the access exists (docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md).
  const reg = readJson(path.join(dest, 'ACCESS_REGISTER.json'), 'ACCESS_REGISTER.json');
  reg.last_reviewed = today;
  for (const it of reg.items || []) it.created_on = today;
  writeJson(path.join(dest, 'ACCESS_REGISTER.json'), reg);

  const result = installPackage(dest, pkg, { fresh: true });
  const check = validateProjectConfig(readJson(path.join(dest, 'project.config.json')));
  return { dest, pkg, result, check };
}

export async function main(argv) {
  const a = parseArgs(argv, { package: 'string', 'client-id': 'string', 'client-name': 'string', plan: 'string', out: 'string', 'repo-owner': 'string', 'repo-name': 'string', maintenance: 'string' });
  if (!a.package) fail('--package <file> is required (build one with deployment/scripts/package-app.mjs or download it from a GitHub Release)');
  const r = createClientProject({
    packageFile: a.package, clientId: a['client-id'], clientName: a['client-name'], plan: a.plan, out: a.out,
    repoOwner: a['repo-owner'] || '', repoName: a['repo-name'] || '', maintenance: (a.maintenance || 'yes') !== 'no',
  });
  console.log(`Created ${r.dest}\n  ${a['client-id']} · ${r.pkg.app} ${r.pkg.version} · ${a.plan} plan · ${r.pkg.files.length} core file(s)`);
  for (const w of r.check.warnings) console.log('  ⚠ ' + w);
  console.log(`
Next (see clients/client-template/CLIENT_SETUP.md):
  1. cd "${r.dest}"
  2. git init -b main && git add -A && git commit -m "Start ${a['client-id']} ${r.pkg.app} ${r.pkg.version}"
  3. Create the PRIVATE GitHub repository and push (gh repo create <owner>/<name> --private --source . --push)
  4. Add the GitHub Environments "test" and "production" and their secrets
  5. node tooling/check.mjs && node tooling/build.mjs`);
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
