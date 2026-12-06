// Release packages: one JSON file that carries an app's Apps Script source at a released version, the commit it was
// built from, a SHA-256 for every file, and the client tooling that matches that release.
//
//   <app>-v<version>.package.json
//   { format, app, name, version, tag, commit, dirty, createdAt, scopes, deployTool,
//     files:   [{ path, sha256, content }],   ← Apps Script source (pushed to the client's project)
//     tooling: [{ path, sha256, content }],   ← becomes tooling/ in the client repository
//     workflows: [{ path, sha256, content }] } ← becomes .github/workflows/ in the client repository
//
// The core lock (core/RELEASE.json in a client repository) is the same document without file contents.
import { CORE_LOCK_FORMAT, PACKAGE_FORMAT, SEMVER_RE, SLUG_RE, fail, hashText, lf, readJson } from './common.mjs';

const SAFE_PATH_RE = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9._\/-]+$/;

function checkEntries(list, what) {
  if (!Array.isArray(list)) fail(`package ${what} must be an array`);
  const seen = new Set();
  for (const f of list) {
    if (!f || typeof f.path !== 'string' || !SAFE_PATH_RE.test(f.path)) fail(`package ${what}: unsafe or missing path ${JSON.stringify(f && f.path)}`);
    if (seen.has(f.path)) fail(`package ${what}: ${f.path} appears twice`);
    seen.add(f.path);
    if (typeof f.content !== 'string') fail(`package ${what}: ${f.path} has no content`);
    if (hashText(f.content) !== f.sha256) fail(`package ${what}: ${f.path} does not match its SHA-256 (the package was changed or damaged; download it again)`);
  }
}

/** Reads and fully verifies a package file. Throws a ToolError on anything wrong. */
export function readPackage(file) {
  const p = readJson(file, 'release package');
  if (p.format !== PACKAGE_FORMAT) fail(`not a release package (format ${JSON.stringify(p.format)}, expected ${PACKAGE_FORMAT})`);
  if (!SLUG_RE.test(p.app || '')) fail('package app ID is missing or invalid');
  if (!SEMVER_RE.test(p.version || '')) fail('package version is missing or not x.y.z');
  if (p.tag !== `${p.app}-v${p.version}`) fail(`package tag ${p.tag} should be ${p.app}-v${p.version}`);
  if (!/^[0-9a-f]{40}$/.test(p.commit || '')) fail('package does not record the full commit it was built from');
  checkEntries(p.files, 'files');
  checkEntries(p.tooling || [], 'tooling');
  checkEntries(p.workflows || [], 'workflows');
  if (!p.files.some((f) => f.path === 'appsscript.json')) fail('package has no appsscript.json');
  return p;
}

export const entry = (path, content) => ({ path, sha256: hashText(content), content: lf(content) });

/** The core lock written to core/RELEASE.json: what was installed, without the file contents. */
export function coreLock(pkg) {
  return {
    $comment: 'Written by tooling/update-core.mjs. Records exactly which released core this repository runs. Do not edit; never edit core/ by hand (put client changes in custom/).',
    format: CORE_LOCK_FORMAT,
    app: pkg.app,
    name: pkg.name,
    version: pkg.version,
    tag: pkg.tag,
    commit: pkg.commit,
    builtAt: pkg.createdAt,
    scopes: pkg.scopes,
    deployTool: pkg.deployTool || null,
    files: pkg.files.map((f) => ({ path: f.path, sha256: f.sha256 })),
  };
}

/** OAuth scopes declared in an appsscript.json text ([] when the project lets Apps Script infer them). */
export function scopesOf(appsscriptJsonText) {
  try {
    const m = JSON.parse(appsscriptJsonText);
    return Array.isArray(m.oauthScopes) ? [...m.oauthScopes].sort() : [];
  } catch {
    return [];
  }
}
