// Opens src/Index.html in headless Chrome the way renderPage_ serves it (boot JSON + the
// DocEngine source printed into the page), with google.script.run wired to the in-memory
// Apps Script fakes. Returns the page, the recorded api calls and a settle() helper.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, fileUrl } from './cdp.mjs';
import { ROOT } from './load-gs.mjs';

const RUNNER_STUB = `(function () {
  function makeRunner(h) { h = h || {};
    return new Proxy({}, { get: function (t, prop) {
      if (prop === 'withSuccessHandler') return function (fn) { return makeRunner(Object.assign({}, h, { success: fn })); };
      if (prop === 'withFailureHandler') return function (fn) { return makeRunner(Object.assign({}, h, { failure: fn })); };
      if (prop === 'withUserObject') return function (o) { return makeRunner(Object.assign({}, h, { userObject: o })); };
      return function () { var args = Array.prototype.slice.call(arguments);
        window.__gasCall({ fn: prop, args: args }).then(function (res) {
          if (res && res.__error) { if (h.failure) h.failure(new Error(res.__error), h.userObject); }
          else { if (h.success) h.success(res, h.userObject); }
        }, function (err) { if (h.failure) h.failure(err, h.userObject); }); };
    } });
  }
  window.google = window.google || {}; window.google.script = window.google.script || {};
  window.google.script.run = makeRunner();
  window.google.script.host = { close: function () {}, editor: { focus: function () {} } };
  window.google.script.url = { getLocation: function (fn) { fn({ hash: '', parameter: {}, parameters: {} }); } };
  window.google.script.history = { push: function () {}, replace: function () {}, setChangeHandler: function () {} };
  window.confirm = function () { return true; };
})();`;

const escapeAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function openSpa(env, { boot, hash = '' } = {}) {
  const raw = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  const html = raw.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)))
    .replace(/<\?!=\s*docEngineJs\s*\?>/g, () => env.run('docEngineFactory_.toString()'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'invoice-manager-spa-'));
  const file = path.join(tmpDir, 'Index.html');
  fs.writeFileSync(file, html, 'utf8');

  const browser = await launch();
  const p = await browser.newPage({ width: 1440, height: 1000 });
  let inFlight = 0;
  const calls = [];
  await p.expose('__gasCall', async ({ fn, args }) => {
    inFlight++;
    try {
      const action = fn === 'api' ? args[0] : fn;
      const payload = fn === 'api' ? (args[1] || {}) : (args[0] || {});
      const res = JSON.parse(JSON.stringify(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload)})`)));
      calls.push({ action, payload, res });
      return res;
    } finally { inFlight--; }
  });
  await p.addScript(RUNNER_STUB);
  const settle = async (ms = 4000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (inFlight === 0) { await p.wait(200); if (inFlight === 0) break; } else { await p.wait(40); }
    }
  };
  await p.goto(fileUrl(file) + (hash ? '#' + hash : ''), 250);
  await settle();
  return {
    p, calls, settle,
    async close() {
      await p.close();
      await browser.close();
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* Windows file locks */ }
    }
  };
}
