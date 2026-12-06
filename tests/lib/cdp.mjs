// Tiny Chrome DevTools Protocol client (no dependencies; Node 22+ for global WebSocket).
// Drives a locally installed Chrome or Edge in headless mode for page tests and screenshots.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Longest any single CDP command may take (an eval with awaitPromise included). Well above
// the slowest real command, well below the 180 s test timeout.
const CDP_TIMEOUT_MS = 60000;

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'
].filter(Boolean);

export function findBrowser() {
  return CANDIDATES.find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } }) || null;
}

// Chrome start-up under a full parallel run (three test files launch browsers at once) took over
// 15 s on a slower machine (2026-10-23); 60 s still fails long before the 180 s test timeout.
const START_TIMEOUT_MS = 60000;

async function waitForJson(url, timeoutMs = START_TIMEOUT_MS) {
  const t0 = Date.now();
  for (;;) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch { /* not up yet */ }
    if (Date.now() - t0 > timeoutMs) throw new Error('Browser did not start: ' + url);
    await new Promise(r => setTimeout(r, 150));
  }
}

export async function launch({ port = 9300 + Math.floor(Math.random() * 500) } = {}) {
  const exe = findBrowser();
  if (!exe) throw new Error('No Chrome/Edge found. Set BROWSER=/path/to/chrome');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-cdp-'));
  const proc = spawn(exe, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions',
    '--hide-scrollbars', '--mute-audio', 'about:blank'
  ], { stdio: 'ignore' });
  let ws;
  try {
    const info = await waitForJson(`http://127.0.0.1:${port}/json/version`);
    ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  } catch (err) {
    // A browser left running keeps this test process alive, so the whole run would hang.
    try { proc.kill(); } catch { /* already gone */ }
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* still locked by the exiting browser */ }
    throw err;
  }

  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject, timer } = pending.get(msg.id);
      clearTimeout(timer);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach(fn => fn(msg));
    }
  };
  // A browser that stops answering must fail the test with the command's name, not stall the run.
  const failAll = reason => { pending.forEach(p => { clearTimeout(p.timer); p.reject(new Error(reason)); }); pending.clear(); };
  ws.onclose = () => failAll('CDP connection closed');
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const mid = ++id;
    const timer = setTimeout(() => { pending.delete(mid); reject(new Error(`CDP ${method} got no reply in ${CDP_TIMEOUT_MS / 1000}s`)); }, CDP_TIMEOUT_MS);
    timer.unref();
    pending.set(mid, { resolve, reject, timer });
    ws.send(JSON.stringify({ id: mid, method, params, sessionId }));
  });

  return {
    browserName: path.basename(exe),
    async newPage({ width = 1280, height = 900, mobile = false } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId);
      const errors = [];
      const consoleMessages = [];
      let loadResolvers = [];
      const bindings = new Map(); // name → async handler, see page.expose()
      const onEvent = msg => {
        if (msg.sessionId !== sessionId) return;
        if (msg.method === 'Runtime.bindingCalled' && bindings.has(msg.params.name)) {
          bindings.get(msg.params.name)(msg.params.payload);
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const d = msg.params.exceptionDetails;
          errors.push('Exception: ' + ((d.exception && d.exception.description) || d.text) + ' @' + (d.url || '') + ':' + d.lineNumber);
        } else if (msg.method === 'Runtime.consoleAPICalled') {
          const text = msg.params.args.map(a => a.value !== undefined ? a.value : a.description || '').join(' ');
          consoleMessages.push({ type: msg.params.type, text });
          if (msg.params.type === 'error') errors.push('console.error: ' + text);
        } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
          errors.push('Log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
        } else if (msg.method === 'Page.loadEventFired') {
          loadResolvers.forEach(r => r());
          loadResolvers = [];
        }
      };
      listeners.add(onEvent);
      await s('Page.enable');
      await s('Runtime.enable');
      await s('Log.enable');
      const page = {
        errors, consoleMessages,
        /** Any DevTools protocol command for this page, e.g. send('Network.setExtraHTTPHeaders', { headers }). */
        send: s,
        /** Runs `source` in every new document before the page's own scripts. */
        async addScript(source) {
          await s('Page.addScriptToEvaluateOnNewDocument', { source });
        },
        /**
         * Makes window[name](arg) available in the page: it returns a Promise
         * resolved with what the Node function `fn(arg)` returns (JSON-serialisable).
         * Call before goto().
         */
        async expose(name, fn) {
          const raw = '__bind_' + name;
          await s('Runtime.addBinding', { name: raw });
          await page.addScript(`(function () {
            let n = 0; const waits = {};
            window.__deliver_${name} = function (id, json) { const w = waits[id]; delete waits[id]; if (w) w(JSON.parse(json)); };
            window.${name} = function (arg) { return new Promise(function (res) { const id = ++n; waits[id] = res; window.${raw}(JSON.stringify({ id: id, arg: arg })); }); };
          })();`);
          bindings.set(raw, async (payload) => {
            const { id, arg } = JSON.parse(payload);
            let result;
            try { result = await fn(arg); } catch (e) { result = { __error: String(e && e.message || e) }; }
            const json = JSON.stringify(result === undefined ? null : result);
            await s('Runtime.evaluate', { expression: `window.__deliver_${name}(${id}, ${JSON.stringify(json)})` }).catch(() => {});
          });
        },
        async viewport(w, h, isMobile = false) {
          await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: isMobile });
        },
        async goto(url, settleMs = 400) {
          const loaded = new Promise(r => loadResolvers.push(r));
          await s('Page.navigate', { url });
          await Promise.race([loaded, new Promise(r => setTimeout(r, 10000))]);
          await new Promise(r => setTimeout(r, settleMs));
        },
        async eval(expression) {
          const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
          if (r.exceptionDetails) throw new Error('eval failed: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
          return r.result.value;
        },
        async wait(ms) { await new Promise(r => setTimeout(r, ms)); },
        async waitFor(expression, timeoutMs = 5000) {
          const t0 = Date.now();
          for (;;) {
            if (await page.eval(`!!(${expression})`)) return true;
            if (Date.now() - t0 > timeoutMs) throw new Error('waitFor timed out: ' + expression);
            await new Promise(r => setTimeout(r, 60));
          }
        },
        async screenshot(file, { fullPage = false } = {}) {
          let clip;
          if (fullPage) {
            const m = await s('Page.getLayoutMetrics');
            clip = { x: 0, y: 0, width: m.cssContentSize.width, height: Math.min(m.cssContentSize.height, 6000), scale: 1 };
          }
          const { data } = await s('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: fullPage });
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, Buffer.from(data, 'base64'));
          return file;
        },
        async setTheme(mode) {
          await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
        },
        async close() { listeners.delete(onEvent); await send('Target.closeTarget', { targetId }); }
      };
      await page.viewport(width, height, mobile);
      return page;
    },
    async close() {
      failAll('browser closed');
      try { ws.close(); } catch { /* ignore */ }
      proc.kill();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* locked on Windows sometimes */ }
    }
  };
}

export function fileUrl(p) {
  return 'file:///' + path.resolve(p).replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
}
