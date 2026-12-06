#!/usr/bin/env node
// Shows where every app stands: manifest version, latest release tag, and commits since that release.
// Read-only. Release state comes from git tags (<app>-v<version>), so nothing has to be written back to the manifest.
//
//   node deployment/scripts/release-status.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compareVersions } from '../tooling/lib/common.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (args) => spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).stdout.trim();

export function releaseStatus() {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
  return Object.entries(manifest.apps).map(([id, a]) => {
    const tags = git(['tag', '--list', `${id}-v*`]).split('\n').filter(Boolean);
    const versions = tags.map((t) => t.slice(id.length + 2)).sort(compareVersions);
    const latest = versions[versions.length - 1] || null;
    const since = latest ? Number(git(['rev-list', '--count', `${id}-v${latest}..HEAD`, '--', a.path]) || 0) : null;
    let state;
    if (['prototype', 'retired'].includes(a.status)) state = `not for release (${a.status})`;
    else if (!latest) state = 'never released';
    else if (versions.includes(a.version)) state = since ? `${since} commit(s) since ${a.version}: raise the version to release them` : 'released, no changes since';
    else state = `${a.version} ready to release`;
    return { id, version: a.version, status: a.status, latest, state };
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const rows = releaseStatus();
  const w = Math.max(...rows.map((r) => r.id.length), 3) + 2; // the longest app id sets the column
  const tw = Math.max(...rows.map((r) => String(r.latest || '-').length), 10) + 2;
  console.log('App'.padEnd(w) + 'Version'.padEnd(10) + 'Latest tag'.padEnd(tw) + 'State');
  for (const r of rows) console.log(r.id.padEnd(w) + r.version.padEnd(10) + String(r.latest || '-').padEnd(tw) + r.state);
}
