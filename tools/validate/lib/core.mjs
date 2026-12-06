// Shared helpers for the repository validators (tools/validate) and the migration tools (tools/migration).
// Node built-ins only, so CI needs no `npm install` to run them.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** Repo-relative locations of the files the tools read. */
export const PATHS = {
  manifest: 'deployment/manifests/apps.json',
  registry: 'docs/migration/migration-registry.json',
  allowlist: 'tools/validate/allowlist.json',
  migrations: 'docs/migration/migrations',
};

/** The four release targets every app must support (architecture decision #7). */
export const ENVIRONMENTS = ['dev', 'demo', 'live', 'template'];

export const toPosix = (p) => p.split(path.sep).join('/');

export function readJson(root, rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return { missing: true };
  try {
    return { value: JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (e) {
    return { error: e.message };
  }
}

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function isGitRepo(root) {
  return fs.existsSync(path.join(root, '.git'));
}

export function git(cwd, args, encoding = 'utf8') {
  const res = spawnSync('git', args, { cwd, encoding, maxBuffer: 1 << 30 });
  if (res.error) throw new Error('git is not available: ' + res.error.message);
  return res;
}

/**
 * Every file that is tracked or would be picked up by `git add -A` (untracked and not ignored).
 * Outside a git repository (test fixtures) it walks the tree, skipping .git and node_modules.
 */
export function listFiles(root) {
  if (isGitRepo(root)) {
    const res = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
    if (res.status !== 0) throw new Error('git ls-files failed: ' + res.stderr);
    return [...new Set(res.stdout.split('\0').filter(Boolean))]
      .filter((f) => !f.endsWith('/'))
      .filter((f) => {
        try {
          return fs.statSync(path.join(root, f)).isFile();
        } catch {
          return false; // tracked but deleted in the working tree
        }
      })
      .sort();
  }
  const out = [];
  (function walk(dir) {
    for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (d.name === '.git' || d.name === 'node_modules') continue;
      const rel = dir ? dir + '/' + d.name : d.name;
      if (d.isDirectory()) walk(rel);
      else if (d.isFile()) out.push(rel);
    }
  })('');
  return out.sort();
}

/** True when git would ignore the path. Outside git there is nothing to check, so it answers null. */
export function isIgnored(root, rel) {
  if (!isGitRepo(root)) return null;
  return git(root, ['check-ignore', '-q', '--no-index', rel]).status === 0;
}

/** Glob → RegExp. `**` crosses folders, `*` and `?` don't. A pattern ending in `/` matches everything below it. */
export function globToRegExp(pattern) {
  if (pattern.endsWith('/')) pattern += '**';
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*' && pattern[i + 1] === '*') {
      if (pattern[i + 2] === '/') {
        re += '(?:.*/)?';
        i += 2;
      } else {
        re += '.*';
        i += 1;
      }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}

export const matchesGlob = (pattern, rel) => globToRegExp(pattern).test(rel);

export function isBinary(buf) {
  return buf.subarray(0, 8000).includes(0);
}

/** CRLF → LF for text, so hashes don't depend on core.autocrlf. Binary content is returned unchanged. */
export function normalizeEol(buf) {
  if (isBinary(buf) || !buf.includes(13)) return buf;
  const out = Buffer.alloc(buf.length);
  let j = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === 13 && buf[i + 1] === 10) continue;
    out[j++] = buf[i];
  }
  return out.subarray(0, j);
}

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

export const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Collects findings by check and level; prints them; decides the exit code. */
export class Report {
  constructor() {
    this.items = [];
  }
  add(level, check, where, message) {
    this.items.push({ level, check, where, message });
  }
  error(check, where, message) {
    this.add('error', check, where, message);
  }
  warn(check, where, message) {
    this.add('warn', check, where, message);
  }
  notice(check, where, message) {
    this.add('notice', check, where, message);
  }
  count(level) {
    return this.items.filter((i) => i.level === level).length;
  }
  for(check) {
    return this.items.filter((i) => i.check === check);
  }
  print(checks, log = console.log) {
    const tag = { error: '[error] ', warn: '[warn]  ', notice: '[note]  ' };
    for (const check of checks) {
      const items = this.for(check);
      const e = items.filter((i) => i.level === 'error').length;
      const w = items.filter((i) => i.level === 'warn').length;
      log(`== ${check}: ${e ? e + ' error(s)' : 'ok'}${w ? ', ' + w + ' warning(s)' : ''}`);
      for (const level of ['error', 'warn', 'notice']) {
        for (const i of items.filter((x) => x.level === level)) log('  ' + tag[level] + (i.where ? i.where + ': ' : '') + i.message);
      }
    }
    log(`\n${this.count('error')} error(s), ${this.count('warn')} warning(s), ${this.count('notice')} note(s).`);
  }
}
