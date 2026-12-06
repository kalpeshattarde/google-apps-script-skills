// Shared helpers for the release and client tooling. Node built-ins only.
// This folder (deployment/tooling/) is copied into every client repository as tooling/, inside each release package,
// so nothing here may import from the rest of the master repository except through lib/scan.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PACKAGE_FORMAT = 'akhq-app-package/1';
export const CORE_LOCK_FORMAT = 'akhq-core-lock/1';

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export const CLIENT_ID_RE = /^CLIENT-\d{3,}$/;
export const SECRET_NAME_RE = /^[A-Z][A-Z0-9_]*$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const SCRIPT_ID_RE = /^[A-Za-z0-9_-]{20,}$/;
export const DEPLOYMENT_ID_RE = /^AKfyc[A-Za-z0-9_-]{20,}$/;
/** Characters allowed in a deployment description: it is passed to clasp on a command line. */
export const LABEL_RE = /^[A-Za-z0-9 ._:()+\/-]{1,100}$/;

export const PLANS = ['master', 'middle'];
export const CLIENT_ENVIRONMENTS = ['test', 'production'];

/** An error meant for the person running the tool: printed without a stack trace. */
export class ToolError extends Error {}
export const fail = (message) => {
  throw new ToolError(message);
};

export const toPosix = (p) => p.split(path.sep).join('/');
export const lf = (text) => String(text).replace(/\r\n/g, '\n');
export const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
/** Hash of a text file with line endings normalised, so Windows checkouts (CRLF) hash the same as Linux ones. */
export const hashText = (text) => sha256(lf(text));

export const mask = (value) => (value ? String(value).slice(0, 6) + '…' : '(not set)');
/** Removes anything that looks like a deployment ID or a long Google ID from text before it is logged. */
export const scrub = (text) =>
  String(text || '')
    .replace(/AKfyc[A-Za-z0-9_-]{10,}/g, (m) => mask(m))
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, (m) => (/[a-z]/.test(m) && /[0-9]/.test(m) ? mask(m) : m));

export function readJson(file, what = path.basename(file)) {
  if (!fs.existsSync(file)) fail(`${what} not found (${file})`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`${what} is not valid JSON: ${e.message}`);
  }
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

export function writeText(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lf(text));
}

/** Files clasp pushes to Apps Script: appsscript.json plus .gs/.js/.html, recursively; dot-folders and node_modules skipped. */
export function pushableFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function walk(rel) {
    for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (d.name.startsWith('.') || d.name === 'node_modules') continue;
      const r = rel ? rel + '/' + d.name : d.name;
      if (d.isDirectory()) walk(r);
      else if (d.isFile() && (r === 'appsscript.json' || /\.(gs|js|html)$/.test(d.name))) out.push(r);
    }
  })('');
  return out.sort();
}

/** Every file under dir (posix paths), skipping .git and node_modules. */
export function allFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function walk(rel) {
    for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (d.name === '.git' || d.name === 'node_modules') continue;
      const r = rel ? rel + '/' + d.name : d.name;
      if (d.isDirectory()) walk(r);
      else if (d.isFile()) out.push(r);
    }
  })('');
  return out.sort();
}

export function compareVersions(a, b) {
  const pa = String(a).split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  const pb = String(b).split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  return 0;
}

/** Minimal flag parser: --name value, --flag (boolean), positional arguments. Unknown flags are an error. */
export function parseArgs(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    const name = a.slice(2);
    if (!(name in spec)) fail(`Unknown option --${name}. Options: ${Object.keys(spec).map((k) => '--' + k).join(', ')}`);
    if (spec[name] === 'boolean') out[name] = true;
    else {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) fail(`--${name} needs a value`);
      if (spec[name] === 'list') (out[name] = out[name] || []).push(v);
      else out[name] = v;
    }
  }
  return out;
}

/** Runs a CLI main(argv) and turns ToolErrors into a clean message and exit code 2. */
export async function runCli(main) {
  try {
    process.exitCode = (await main(process.argv.slice(2))) || 0;
  } catch (e) {
    if (e instanceof ToolError) {
      console.error('✖ ' + e.message);
      process.exitCode = 2;
    } else throw e;
  }
}

/** True when `child` is `parent` or inside it. */
export function isInside(parent, child) {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}
