// Every copy button waits for the browser before saying "copied". When the browser refuses (it can inside Google's app
// frame) and the page says "copied" anyway, the clipboard still holds whatever was copied before, and staff paste that,
// perhaps another client's message, into a client's chat. Static check of every app page; the behaviour itself is
// checked in headless Chrome by the CA and Travel browser tests (refused, then allowed).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));

/** Every navigator.clipboard.writeText(...) call in an app page whose outcome is not handled (.then or .catch). */
function unconfirmedCopies() {
  const found = [];
  for (const app of Object.values(manifest.apps)) {
    const dir = path.join(REPO_ROOT, app.path, 'src');
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((n) => n.endsWith('.html'))) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      const re = /clipboard\.writeText\(/g;
      let m;
      while ((m = re.exec(text))) {
        let depth = 1;
        let i = m.index + m[0].length;
        for (; i < text.length && depth; i++) {
          if (text[i] === '(') depth++;
          else if (text[i] === ')') depth--;
        }
        if (!/^\s*\.(then|catch)\(/.test(text.slice(i, i + 40))) found.push(`${app.path}/src/${file}:${text.slice(0, m.index).split('\n').length}`);
      }
    }
  }
  return found;
}

test('copy buttons say "copied" only after the browser has copied', () => {
  assert.deepEqual(unconfirmedCopies(), [],
    'put the "copied" message in .then(...); when the browser refuses, try document.execCommand(\'copy\') on the selected text, and if that fails too, leave it selected for Ctrl+C (see copyText in apps/password-locker/src/App.html)');
});
