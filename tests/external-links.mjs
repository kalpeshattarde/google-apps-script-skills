#!/usr/bin/env node
// Checks that the official documentation URLs used by the catalog (catalog/src/docs.mjs)
// and the https links in the kit's Markdown still respond. Needs network access.
//   node tests/external-links.mjs            (or: node tests/run-all.mjs --external)
// 2xx/3xx = ok. 401/403/429 = reachable but blocked for robots — reported, not failed.
// Anything else (404, 5xx, DNS, timeout) fails the run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { DOC } = await import(pathToFileURL(path.join(ROOT, 'catalog/src/docs.mjs')).href);
const urls = new Set(Object.values(DOC).map(d => d.url));

(function walk(dir) {
  for (const f of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) { if (!['node_modules', '.git', 'backup', 'dist', 'reference'].includes(f.name)) walk(p); }
    else if (f.name.endsWith('.md')) {
      const text = fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/```[\s\S]*?```/g, '');
      for (const m of text.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)) urls.add(m[1]);
    }
  }
})('');

async function check(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'apps-script-kit-link-check/1.0' } });
      if (res.ok) return { url, status: res.status, ok: true };
      if (method === 'GET' || ![405, 404, 400].includes(res.status)) return { url, status: res.status, ok: false, blocked: [401, 403, 429].includes(res.status) };
    } catch (e) {
      if (method === 'GET') return { url, status: e.name === 'TimeoutError' ? 'timeout' : e.message, ok: false };
    }
  }
}

const list = [...urls].sort();
const results = [];
for (let i = 0; i < list.length; i += 8) results.push(...await Promise.all(list.slice(i, i + 8).map(check)));
const bad = results.filter(r => !r.ok && !r.blocked);
const blocked = results.filter(r => r.blocked);
console.log(`${results.length} URLs: ${results.filter(r => r.ok).length} ok, ${blocked.length} blocked for robots, ${bad.length} failed`);
blocked.forEach(r => console.log(`  blocked ${r.status}  ${r.url}`));
bad.forEach(r => console.log(`  FAILED  ${r.status}  ${r.url}`));
process.exit(bad.length ? 1 : 0);
