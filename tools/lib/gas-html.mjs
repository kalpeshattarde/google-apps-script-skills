// HtmlService and ContentService for the local deployment emulator (tools/lib/gas-local.mjs).
//
// Models the documented behaviour (sources in research/sources.md):
//  - Templates: <? code ?>, <?= printed with escaping ?>, <?!= printed as is ?>; properties set on
//    the template object are variables inside it; scriptlets can call any server function;
//    evaluate() runs them once on the server (developers.google.com/apps-script/guides/html/templates).
//  - Google's contextual escaping is approximated: HTML text and attributes are entity-escaped,
//    inside <script> a JSON literal is printed. URL and CSS contexts get no special treatment.
//  - createHtmlOutputFromFile does not run scriptlets (that is what makes include() static).
//  - ContentService output reaches the client through a one-time URL (guides/content).
// The browser side gets a google.script shim (run, host, url, history) that calls the emulator.
// Nothing here talks to Google.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
// For JSON inside <script>: stops "</script" and "<!--" from ending or changing the block.
// U+2028/U+2029 are line terminators in older JavaScript; escape them too (built at run time so this
// source file contains no raw separator characters).
const LINE_SEPARATORS = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
const jsonForScript = (v) => (JSON.stringify(v === undefined ? null : v) || 'null').replace(/</g, '\\u003c')
  .replace(LINE_SEPARATORS, (c) => '\\u' + c.charCodeAt(0).toString(16));

/**
 * Turns template text into JavaScript source for a function (vars, print, printScript) → string.
 * Runs in sloppy mode inside the project's VM context, so template variables resolve through `with`
 * and global functions (include(), your own helpers) resolve like in Apps Script.
 */
export function compileTemplate(text, filename = 'template') {
  const parts = [];
  const re = /<\?(!=|=)?([\s\S]*?)\?>/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ kind: 'text', value: text.slice(last, m.index), at: last });
    parts.push({ kind: m[1] === '!=' ? 'raw' : m[1] === '=' ? 'print' : 'code', value: m[2], at: m.index });
    last = re.lastIndex;
  }
  if (last < text.length) parts.push({ kind: 'text', value: text.slice(last), at: last });
  if (/<\?/.test(text.replace(re, ''))) throw new Error(filename + ': a scriptlet is not closed with ?>');

  const inScript = (pos) => { // inside an open <script> element at this position?
    const before = text.slice(0, pos).toLowerCase();
    return before.lastIndexOf('<script') > before.lastIndexOf('</script');
  };
  const body = parts.map((p) => {
    if (p.kind === 'text') return '__o.push(' + JSON.stringify(p.value) + ');';
    if (p.kind === 'code') return p.value + '\n;';
    const expr = p.value.trim().replace(/;+\s*$/, '');
    if (!expr) return '';
    if (p.kind === 'raw') return '__o.push(__raw(' + expr + '));';
    return '__o.push(' + (inScript(p.at) ? '__script(' : '__html(') + expr + '));';
  }).join('\n');
  return '(function (__vars, __html, __script, __raw) { var __o = []; with (__vars) {\n' + body + '\n} return __o.join(""); })';
}

export const printers = {
  html: (v) => (v === null || v === undefined ? '' : escapeHtml(v)),
  script: (v) => jsonForScript(v),
  raw: (v) => (v === null || v === undefined ? '' : String(v))
};

// ------------------------------------------------------------ output objects
const MIME = { ATOM: 'application/atom+xml', CSV: 'text/csv', ICAL: 'text/calendar', JAVASCRIPT: 'application/javascript', JSON: 'application/json', RSS: 'application/rss+xml', TEXT: 'text/plain', VCARD: 'text/vcard', XML: 'text/xml' };

export function textOutput(content = '') {
  const o = {
    kind: 'text', content: String(content), mime: 'TEXT', downloadName: null,
    setMimeType(m) { o.mime = String(m || 'TEXT'); return o; },
    getMimeType: () => o.mime,
    getContent: () => o.content,
    setContent(c) { o.content = String(c); return o; },
    append(c) { o.content += String(c); return o; },
    clear() { o.content = ''; return o; },
    downloadAsFile(name) { o.downloadName = String(name); return o; },
    getFileName: () => o.downloadName
  };
  return o;
}

export function htmlOutput(content = '') {
  const o = {
    kind: 'html', content: String(content), title: '', metaTags: [], favicon: '', xfo: 'DEFAULT', width: null, height: null,
    setTitle(t) { o.title = String(t); return o; }, getTitle: () => o.title,
    addMetaTag(name, value) { o.metaTags.push({ name: String(name), content: String(value) }); return o; },
    getMetaTags: () => o.metaTags.slice(),
    setFaviconUrl(u) { o.favicon = String(u); return o; }, getFaviconUrl: () => o.favicon,
    setXFrameOptionsMode(m) { o.xfo = String(m); return o; },
    setSandboxMode() { return o; }, // only the IFRAME sandbox remains; the call changes nothing
    setWidth(w) { o.width = w; return o; }, setHeight(h) { o.height = h; return o; },
    getWidth: () => o.width, getHeight: () => o.height,
    getContent: () => o.content,
    setContent(c) { o.content = String(c); return o; },
    append(c) { o.content += String(c); return o; },
    appendUntrusted(c) { o.content += escapeHtml(c); return o; },
    clear() { o.content = ''; return o; },
    asTemplate() { return null; },
    getBlob: () => ({ getDataAsString: () => o.content, getContentType: () => 'text/html', getBytes: () => Buffer.from(o.content) }),
    getAs: (type) => ({ getDataAsString: () => o.content, getContentType: () => type, getBytes: () => Buffer.from(o.content), setName() { return this; } })
  };
  return o;
}

/**
 * HtmlService and ContentService bound to the emulator.
 * hooks.readHtml(name) → file text or null · hooks.runInContext(source) → value in the running script's context
 */
export function createServices(hooks) {
  const template = (text, filename) => {
    const t = {
      evaluate() {
        const fn = hooks.runInContext(compileTemplate(text, filename));
        const vars = {};
        for (const k of Object.keys(t)) if (typeof t[k] !== 'function') vars[k] = t[k];
        return htmlOutput(fn(vars, printers.html, printers.script, printers.raw));
      },
      getRawContent: () => text,
      getCode: () => compileTemplate(text, filename),
      getCodeWithComments: () => compileTemplate(text, filename)
    };
    return t;
  };
  const file = (name) => {
    const text = hooks.readHtml(String(name));
    // Apps Script's wording for a missing file (the kit's WebApp.gs catches it for uninstalled pages).
    if (text === null || text === undefined) throw new Error('No HTML file named ' + name + ' was found.');
    return text;
  };
  const HtmlService = {
    createTemplateFromFile: (name) => template(file(name), name),
    createTemplate: (html) => template(String(html), 'template'),
    createHtmlOutputFromFile: (name) => htmlOutput(file(name)),
    createHtmlOutput: (html) => htmlOutput(html === undefined ? '' : html),
    XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' },
    SandboxMode: { IFRAME: 'IFRAME', NATIVE: 'NATIVE', EMULATED: 'EMULATED' }
  };
  const ContentService = {
    createTextOutput: (content) => textOutput(content === undefined ? '' : content),
    MimeType: Object.fromEntries(Object.keys(MIME).map(k => [k, k]))
  };
  return { HtmlService, ContentService };
}

export const contentTypeOf = (mime) => (MIME[mime] || 'text/plain') + '; charset=utf-8';

// ------------------------------------------------------------ serving a page
/**
 * The HTML document for an HtmlOutput. Google serves the page inside a sandboxed iframe on a
 * googleusercontent.com domain and builds the outer page from setTitle/addMetaTag/setFaviconUrl;
 * meta and title tags written in the file are ignored (HTML Service best practices). The emulator
 * serves one top-level document: it adds those settings, drops the ignored tags (reporting them),
 * and puts the google.script shim first so the page's own scripts can use it.
 */
export function pageDocument(out, { shim, badge = true } = {}) {
  const warnings = [];
  let html = out.content;
  html = html.replace(/<meta\b[^>]*\bname\s*=\s*["']?viewport["']?[^>]*>/gi, () => { warnings.push('A viewport <meta> tag in the HTML is ignored by Apps Script; use HtmlOutput.addMetaTag.'); return ''; });
  html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, () => { warnings.push('A <title> in the HTML is ignored by Apps Script; use HtmlOutput.setTitle.'); return ''; });
  const head = [
    '<meta charset="utf-8">',
    out.title ? '<title>' + escapeHtml(out.title) + '</title>' : '',
    ...out.metaTags.map(m => '<meta name="' + escapeHtml(m.name) + '" content="' + escapeHtml(m.content) + '">'),
    out.favicon ? '<link rel="icon" href="' + escapeHtml(out.favicon) + '">' : '',
    '<script>' + shim + '</script>'
  ].filter(Boolean).join('\n');
  const mark = badge
    ? '<div style="position:fixed;right:4px;bottom:4px;z-index:2147483647;max-width:60vw;padding:2px 6px;border-radius:4px;background:#111c;color:#fff;font:11px/1.4 system-ui,sans-serif;pointer-events:none">Local Apps Script emulator — not a Google deployment</div>'
    : '';
  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, (h) => h + '\n' + head + '\n');
  } else {
    html = '<!DOCTYPE html>\n<html>\n<head>\n' + head + '\n</head>\n<body>\n' + html + '\n</body>\n</html>';
  }
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, mark + '</body>') : html + mark;
  return { html, warnings };
}

/** Browser-side google.script for one deployment. Contains no "</script" (it is inlined). */
export function clientShim({ runUrl, deployment, mode }) {
  const cfg = jsonForScript({ runUrl, deployment, mode });
  return `(function () {
  var CFG = ${cfg};
  // Documented: only primitives, plain objects/arrays and a lone <form> may cross google.script.run.
  function prohibited(v, seen) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'function') return 'a function';
    if (typeof v !== 'object') return '';
    if (Object.prototype.toString.call(v) === '[object Date]') return 'a Date';
    if (typeof Node !== 'undefined' && v instanceof Node) return 'a DOM element';
    if (seen.indexOf(v) !== -1) return ''; seen.push(v);
    for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) { var r = prohibited(v[k], seen); if (r) return r; }
    return '';
  }
  // A form's named fields; a chosen file becomes a Blob on the server (sent as base64).
  function formValues(form) {
    var o = {}, reads = [];
    for (var i = 0; i < form.elements.length; i++) {
      var el = form.elements[i];
      if (!el.name || el.disabled) continue;
      if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) continue;
      if (el.type === 'file') {
        if (el.files && el.files[0]) reads.push(readFile(el.name, el.files[0], o));
        continue;
      }
      o[el.name] = el.value;
    }
    return Promise.all(reads).then(function () { return o; });
  }
  function readFile(name, file, o) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result); o[name] = { __blob: { name: file.name, type: file.type || 'application/octet-stream', b64: s.slice(s.indexOf(',') + 1) } }; resolve(); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(file);
    });
  }
  // Sidebars and dialogs live in the dashboard's iframe: closing, resizing and what a call opened go to it.
  function toHost(msg) { if (CFG.mode === 'container' && window.parent !== window) window.parent.postMessage(msg, location.origin); }
  function runner(onOk, onFail, userObject) {
    return new Proxy({}, { get: function (_, name) {
      if (name === 'withSuccessHandler') return function (f) { return runner(f, onFail, userObject); };
      if (name === 'withFailureHandler') return function (f) { return runner(onOk, f, userObject); };
      if (name === 'withUserObject') return function (u) { return runner(onOk, onFail, u); };
      if (typeof name !== 'string' || name === 'then') return undefined;
      return function () {
        var args = Array.prototype.slice.call(arguments);
        var isForm = args.length === 1 && typeof HTMLFormElement !== 'undefined' && args[0] instanceof HTMLFormElement;
        var bad = isForm ? '' : prohibited(args, []);
        var call = bad
          ? Promise.reject(new Error('Invalid argument: ' + bad + ' cannot be passed to google.script.run.'))
          : (isForm ? formValues(args[0]).then(function (o) { return [o]; }) : Promise.resolve(args)).then(function (sent) {
              return fetch(CFG.runUrl, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deployment: CFG.deployment, mode: CFG.mode, fn: name, args: sent }) });
            })
              .then(function (r) { return r.json(); })
              .then(function (res) {
                if (res.effects) toHost({ type: 'gas:effects', effects: res.effects });
                if (!res.ok) { var e = new Error(res.error.message); e.name = res.error.name || 'ScriptError'; throw e; } return res.value;
              });
        call.then(function (v) { setTimeout(function () { if (onOk) onOk(v, userObject); }, 0); },
          function (e) { setTimeout(function () { if (onFail) onFail(e, userObject); else console.error(e); }, 0); });
      };
    } });
  }
  function locationInfo() {
    var p = new URLSearchParams(location.search), parameter = {}, parameters = {};
    p.forEach(function (v, k) { if (!(k in parameter)) parameter[k] = v; (parameters[k] = parameters[k] || []).push(v); });
    return { hash: location.hash.replace(/^#/, ''), parameter: parameter, parameters: parameters };
  }
  function urlFor(query, hash) {
    var q = new URLSearchParams();
    if (query) Object.keys(query).forEach(function (k) { [].concat(query[k]).forEach(function (v) { q.append(k, v); }); });
    var s = q.toString();
    return location.pathname + (s ? '?' + s : '') + (hash ? '#' + hash : '');
  }
  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null, undefined),
    host: { origin: location.origin,
      close: function () { toHost({ type: 'gas:close', token: CFG.deployment }); },
      setHeight: function (h) { toHost({ type: 'gas:resize', token: CFG.deployment, height: Number(h) }); },
      setWidth: function (w) { toHost({ type: 'gas:resize', token: CFG.deployment, width: Number(w) }); },
      editor: { focus: function () {} } },
    url: { getLocation: function (cb) { cb(locationInfo()); } },
    history: {
      push: function (state, query, hash) { history.pushState(state, '', urlFor(query, hash)); },
      replace: function (state, query, hash) { history.replaceState(state, '', urlFor(query, hash)); },
      setChangeHandler: function (fn) { window.addEventListener('popstate', function (ev) { fn({ state: ev.state, location: locationInfo() }); }); }
    }
  };
})();`;
}
