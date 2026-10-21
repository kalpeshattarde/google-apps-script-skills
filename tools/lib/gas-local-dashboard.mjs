// The local emulator's dashboard (served at /__gas/ by tools/lib/gas-local.mjs).
// Static markup; all data is rendered with DOM APIs and textContent (kit rule: no innerHTML with data).
export function dashboardHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Apps Script emulator</title>
<style>
:root { --bg:#f7f7f8; --card:#fff; --text:#1d1d1f; --muted:#5f6368; --line:#dadce0; --accent:#0b57d0; --bad:#b3261e; --good:#146c2e; }
@media (prefers-color-scheme: dark) { :root { --bg:#141416; --card:#1e1f22; --text:#e8eaed; --muted:#9aa0a6; --line:#3c4043; --accent:#8ab4f8; --bad:#f28b82; --good:#81c995; } }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--text); font:14px/1.45 system-ui, -apple-system, Segoe UI, sans-serif; }
header { padding:16px; border-bottom:1px solid var(--line); background:var(--card); }
h1 { font-size:18px; margin:0 0 4px; } h2 { font-size:15px; margin:0 0 8px; }
main { display:grid; gap:12px; padding:12px; grid-template-columns:repeat(auto-fit, minmax(min(100%, 420px), 1fr)); }
section { background:var(--card); border:1px solid var(--line); border-radius:8px; padding:12px; min-width:0; }
.muted { color:var(--muted); font-size:12px; }
table { width:100%; border-collapse:collapse; font-size:13px; }
th, td { text-align:left; padding:4px 6px; border-bottom:1px solid var(--line); vertical-align:top; overflow-wrap:anywhere; }
th { overflow-wrap:normal; white-space:nowrap; }
button { font:inherit; padding:5px 10px; border-radius:6px; border:1px solid var(--line); background:var(--card); color:var(--text); cursor:pointer; }
button.primary { background:var(--accent); color:#fff; border-color:var(--accent); }
input, textarea, select { font:inherit; width:100%; padding:6px; border:1px solid var(--line); border-radius:6px; background:var(--bg); color:var(--text); }
textarea { min-height:70px; font-family:ui-monospace, Consolas, monospace; font-size:12px; }
label { font-size:12px; color:var(--muted); display:block; margin-top:6px; }
pre { white-space:pre-wrap; overflow-wrap:anywhere; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px; font-size:12px; max-height:280px; overflow:auto; }
a { color:var(--accent); }
.row { display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-top:6px; }
.bad { color:var(--bad); } .good { color:var(--good); }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.cell { cursor:cell; min-width:48px; }
.cell:hover { background:var(--bg); }
#sidebar { position:fixed; top:0; right:0; bottom:0; width:300px; max-width:100vw; display:flex; flex-direction:column; background:var(--card); border-left:1px solid var(--line); box-shadow:-4px 0 16px #0003; z-index:5; }
#sidebar[hidden] { display:none; }
#sidebar iframe, #dialog iframe { border:0; width:100%; background:#fff; display:block; }
#sidebar iframe { flex:1; }
.bar { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 8px; border-bottom:1px solid var(--line); }
#dialog { padding:0; border:1px solid var(--line); border-radius:8px; background:var(--card); color:var(--text); max-width:calc(100vw - 16px); }
#menus select { width:auto; }
</style>
</head>
<body>
<header>
  <h1>Local Apps Script emulator</h1>
  <div class="muted">Runs your project on the kit's in-memory fakes and answers like a deployment. Nothing is sent to Google, email or other services — this is not a real deployment. <span id="project"></span></div>
</header>
<main>
  <section aria-labelledby="h-id"><h2 id="h-id">Signed-in account</h2>
    <div>Requests from this browser run as <strong id="who"></strong>.</div>
    <div class="row" id="people"></div>
    <label for="custom">Another account</label>
    <div class="row"><input id="custom" placeholder="name@domain"><button id="set-user">Use</button></div>
    <p class="muted" id="manifest"></p>
  </section>

  <section aria-labelledby="h-dep"><h2 id="h-dep">Deployments</h2>
    <div>Test deployment (saved code, editors only): <a id="dev-link" target="_blank" rel="noopener">/dev</a></div>
    <table><thead><tr><th>Version</th><th>Deployment</th><th></th></tr></thead><tbody id="deps"></tbody></table>
    <label for="desc">Description of the new version</label>
    <div class="row"><input id="desc" placeholder="v2: bookings page"><button class="primary" id="new-dep">New deployment</button></div>
    <p class="muted">Releases: use "New version" on an existing deployment so its /exec URL stays the same.</p>
  </section>

  <section aria-labelledby="h-run"><h2 id="h-run">Run a function (as the owner, saved code)</h2>
    <label for="fn">Function</label><input id="fn" placeholder="setupDatabase">
    <label for="args">Arguments (JSON array)</label><input id="args" value="[]">
    <div class="row"><button class="primary" id="run">Run</button></div>
    <pre id="run-out" aria-live="polite"></pre>
  </section>

  <section aria-labelledby="h-trg"><h2 id="h-trg">Triggers</h2>
    <table><thead><tr><th>Handler</th><th>Schedule</th><th>Last run</th><th></th></tr></thead><tbody id="triggers"></tbody></table>
    <div class="row"><button id="tick">Fire due time-driven triggers</button></div>
    <label for="advance-min">Advance the emulated clock (minutes), then fire what is due</label>
    <div class="row"><input id="advance-min" type="number" min="1" value="60" style="width:7em"><button id="advance">Advance</button><span class="muted" id="clock"></span></div>
    <p class="muted">Installable triggers run as the owner on the saved code. Start the emulator with --clock to fire them on schedule.</p>
  </section>

  <section aria-labelledby="h-exe" style="grid-column:1/-1"><h2 id="h-exe">Executions</h2>
    <div style="overflow:auto"><table><thead><tr><th>#</th><th>Started</th><th>Kind</th><th>Function</th><th>Account</th><th>Code</th><th>ms</th><th>Status</th></tr></thead><tbody id="execs"></tbody></table></div>
    <pre id="exec-logs" aria-live="polite">Select an execution to see its log.</pre>
  </section>

  <section aria-labelledby="h-data"><h2 id="h-data">Spreadsheet (bound script)</h2>
    <div class="row"><button class="primary" id="open-ss">Open spreadsheet (onOpen)</button><span id="menus" class="row" role="group" aria-label="Script menus"></span></div>
    <p class="muted">Opening runs the simple onOpen(e) trigger, which builds the menus. Click a cell to type into it as the signed-in person: onEdit(e) and installable edit triggers run (script writes never fire them). Sidebars and dialogs open here.</p>
    <div class="row" id="sheets"></div>
    <div style="overflow:auto"><table id="sheet-table"></table></div>
    <label for="form-answers">A Google Form response (JSON: question → answer)</label>
    <div class="row"><input id="form-answers" value='{"Name":"Asha","Email":"asha@example.com"}'><button id="send-form">Submit response</button></div>
    <pre id="ss-out" aria-live="polite"></pre>
    <div class="row"><button id="reset" class="bad">Reset all data</button></div>
  </section>

  <section aria-labelledby="h-props"><h2 id="h-props">Script Properties</h2>
    <div id="props" class="muted"></div>
    <label for="pk">Name</label><input id="pk" placeholder="WEBHOOK_KEY_RAZORPAY">
    <label for="pv">Value (write-only; empty deletes)</label><input id="pv" type="password" autocomplete="off">
    <div class="row"><button id="set-prop">Save</button></div>
    <p class="muted">Use test values only: the emulator keeps them in .gas-local/state.json (git-ignored) and never calls real services.</p>
  </section>

  <section aria-labelledby="h-hook"><h2 id="h-hook">Send a webhook (POST to doPost)</h2>
    <label for="hook-target">Deployment</label><select id="hook-target"></select>
    <label for="hook-query">Query string</label><input id="hook-query" value="source=razorpay&amp;key=">
    <label for="hook-type">Content type</label><input id="hook-type" value="application/json">
    <label for="hook-body">Body</label><textarea id="hook-body">{"event":"payment_link.paid","id":"evt_test_1"}</textarea>
    <div class="row"><button class="primary" id="send-hook">Send</button></div>
    <pre id="hook-out" aria-live="polite"></pre>
    <p class="muted">Like Google, the reply comes through a one-time redirect; request headers are not visible to doPost.</p>
  </section>

  <section aria-labelledby="h-api"><h2 id="h-api">Execution API (scripts.run)</h2>
    <label for="api-target">Deployment</label><select id="api-target"></select>
    <label for="api-fn">Function</label><input id="api-fn" value="api">
    <label for="api-params">Parameters (JSON array)</label><input id="api-params" value='["session.get", {}]'>
    <div class="row"><label style="margin:0"><input type="checkbox" id="api-dev" style="width:auto"> devMode (saved code; owner only)</label></div>
    <div class="row"><button class="primary" id="call-api">Call</button></div>
    <pre id="api-out" aria-live="polite"></pre>
    <p class="muted">Needs "executionApi" in appsscript.json, like a real API-executable deployment.</p>
  </section>

  <section aria-labelledby="h-out"><h2 id="h-out">Outbox and outgoing calls (nothing is sent)</h2>
    <div class="muted" id="quota"></div>
    <table><thead><tr><th>Email to</th><th>Subject</th></tr></thead><tbody id="mail"></tbody></table>
    <div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Method</th><th>URL (answered from .gas-local/fetch-fixtures.json)</th></tr></thead><tbody id="fetches"></tbody></table></div>
  </section>
</main>
<aside id="sidebar" hidden aria-label="Script sidebar"><div class="bar"><strong id="sidebar-title">Sidebar</strong><button type="button" id="sidebar-close" aria-label="Close sidebar">×</button></div><iframe id="sidebar-frame" title="Script sidebar"></iframe></aside>
<dialog id="dialog" aria-labelledby="dialog-title"><div class="bar"><strong id="dialog-title">Dialog</strong><button type="button" id="dialog-close" aria-label="Close dialog">×</button></div><iframe id="dialog-frame" title="Script dialog"></iframe></dialog>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var state = null, selectedExec = null;
  function el(tag, attrs, text) { var e = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text !== undefined && text !== null) e.textContent = String(text); return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function post(action, body) { return fetch('/__gas/api/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }); }
  function show(pre, value) { pre.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2); }
  function button(label, onClick) { var b = el('button', { type: 'button' }, label); b.addEventListener('click', onClick); return b; }
  function td(text) { return el('td', null, text); }

  function render(s) {
    state = s;
    $('project').textContent = 'Project: ' + s.project + ' · owner ' + s.owner + ' · time limit ' + Math.round(s.timeLimitMs / 1000) + ' s';
    $('who').textContent = s.user;
    var domain = s.owner.split('@')[1] || 'example.com';
    var people = clear($('people'));
    [s.owner, 'staff@' + domain, 'outsider@other.example', 'anonymous'].forEach(function (u) { people.appendChild(button(u, function () { setUser(u); })); });
    var m = s.manifest || {};
    $('manifest').textContent = 'appsscript.json (saved code): web app ' + (m.webapp ? 'execute as ' + m.webapp.executeAs + ', access ' + m.webapp.access : 'not configured') + ' · Execution API ' + (m.executionApi ? 'access ' + m.executionApi.access : 'not configured') + ' · time zone ' + (m.timeZone || '?');
    $('dev-link').href = s.head.url; $('dev-link').textContent = s.head.url;

    var deps = clear($('deps'));
    if (!s.deployments.length) { var r0 = el('tr'); var c0 = el('td', { colspan: '3' }, 'No deployment yet — create one below.'); r0.appendChild(c0); deps.appendChild(r0); }
    s.deployments.slice().reverse().forEach(function (d) {
      var tr = el('tr');
      tr.appendChild(td('v' + d.version + (d.description ? ' — ' + d.description : '')));
      var cell = el('td'); var a = el('a', { href: d.url, target: '_blank', rel: 'noopener' }, d.url); cell.appendChild(a); cell.appendChild(el('div', { class: 'muted' }, 'API: POST ' + d.api)); tr.appendChild(cell);
      var act = el('td'); act.appendChild(button('New version', function () { post('deploy', { deploymentId: d.id, description: $('desc').value }).then(refreshWith); })); tr.appendChild(act);
      deps.appendChild(tr);
    });
    ['hook-target', 'api-target'].forEach(function (id) {
      var sel = $(id), keep = sel.value; clear(sel);
      if (id === 'hook-target') sel.appendChild(el('option', { value: s.head.url }, 'Test deployment (/dev)'));
      s.deployments.slice().reverse().forEach(function (d) { sel.appendChild(el('option', { value: id === 'hook-target' ? d.url : d.id }, 'v' + d.version + ' ' + d.id)); });
      if (keep) sel.value = keep;
    });

    var trg = clear($('triggers'));
    if (!s.triggers.length) { var tr0 = el('tr'); tr0.appendChild(el('td', { colspan: '4' }, 'No triggers. Run installTriggers() above to create the kit\\'s triggers.')); trg.appendChild(tr0); }
    s.triggers.forEach(function (t) {
      var tr = el('tr'); tr.appendChild(td(t.handler)); tr.appendChild(td(t.schedule + (t.fired ? ' (fired)' : ''))); tr.appendChild(td(t.lastRun || '—'));
      var c = el('td'); c.appendChild(button('Run now', function () { post('trigger', { id: t.id }).then(refreshWith); })); tr.appendChild(c); trg.appendChild(tr);
    });

    var ex = clear($('execs'));
    s.executions.forEach(function (x) {
      var tr = el('tr', { tabindex: '0', style: 'cursor:pointer' });
      [x.id, x.started.replace('T', ' ').slice(0, 19), x.kind, x.function, x.user, x.version, x.durationMs].forEach(function (v) { tr.appendChild(td(v)); });
      var st = td(x.status + (x.error ? ': ' + x.error : '')); st.className = x.status === 'Completed' ? 'good' : x.status === 'Running' ? '' : 'bad'; tr.appendChild(st);
      var pick = function () { selectedExec = x.id; showLogs(); };
      tr.addEventListener('click', pick); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') pick(); });
      ex.appendChild(tr);
    });
    showLogs();

    var sh = clear($('sheets'));
    s.sheets.forEach(function (x) { sh.appendChild(button(x.name + ' (' + x.rows + ')', function () { viewSheet(x.name); })); });
    renderMenus(s.menus);
    $('clock').textContent = 'Emulated clock: ' + String(s.clock || '').replace('T', ' ').slice(0, 19) + ' UTC';
    $('props').textContent = s.properties.length ? 'Set: ' + s.properties.join(', ') : 'No Script Properties set.';
    $('quota').textContent = 'MailApp quota left today (emulated): ' + s.mailQuotaLeft;
    var mail = clear($('mail')); s.mail.forEach(function (m) { var tr = el('tr'); tr.appendChild(td(m.to)); tr.appendChild(td(m.subject)); mail.appendChild(tr); });
    var fx = clear($('fetches')); s.fetches.forEach(function (f) { var tr = el('tr'); tr.appendChild(td(f.method)); tr.appendChild(td(f.url)); fx.appendChild(tr); });
  }

  function showLogs() {
    if (!state || selectedExec === null) return;
    var x = state.executions.filter(function (e) { return e.id === selectedExec; })[0];
    if (!x) return;
    show($('exec-logs'), '#' + x.id + ' ' + x.kind + ' ' + x.function + ' — ' + x.status + (x.error ? '\\n' + x.error : '') + '\\n\\n' + (x.logs.length ? x.logs.map(function (l) { return '[' + l.level + '] ' + l.line; }).join('\\n') : '(no log lines)'));
  }
  var openSheet = null, lastMenus = '';
  function viewSheet(name) {
    openSheet = name;
    fetch('/__gas/api/sheet?name=' + encodeURIComponent(name)).then(function (r) { return r.json(); }).then(function (res) {
      var t = clear($('sheet-table')); if (!res.ok) return;
      var rows = res.data.rows, cols = 1;
      rows.forEach(function (r) { cols = Math.max(cols, r.length + 1); });
      for (var i = 0; i <= rows.length; i++) {
        var tr = el('tr'), row = rows[i] || [];
        for (var j = 0; j < cols; j++) {
          var v = row[j] === null || row[j] === undefined ? '' : row[j];
          var c = el(i === 0 ? 'th' : 'td', { class: 'cell', tabindex: '0', title: name + ' row ' + (i + 1) + ', column ' + (j + 1) }, v);
          (function (r, col, value) {
            var edit = function () {
              var nv = prompt('New value for ' + name + ' row ' + r + ', column ' + col + ' (typed by a person, so onEdit runs)', value);
              if (nv !== null) post('edit', { sheet: name, row: r, col: col, value: nv }).then(results);
            };
            c.addEventListener('click', edit); c.addEventListener('keydown', function (e) { if (e.key === 'Enter') edit(); });
          })(i + 1, j + 1, v);
          tr.appendChild(c);
        }
        t.appendChild(tr);
      }
    });
  }
  /** Shows what spreadsheet actions ran, opens the sidebars/dialogs they asked for. */
  function results(res) {
    if (!res || !res.ok) { alert((res && res.error) || 'Failed'); return refresh(); }
    var list = res.data.results || [];
    show($('ss-out'), list.length ? list.map(function (r) { return r.kind + ' ' + r.function + ': ' + r.status + (r.error ? ' — ' + r.error : ''); }).join('\\n') : 'No script code ran (no onOpen/onEdit or matching trigger).');
    list.forEach(function (r) { effects(r.effects); });
    if (res.data.menus) renderMenus(res.data.menus);
    if (openSheet) viewSheet(openSheet);
    return refresh();
  }
  function effects(fx) {
    if (!fx) return;
    (fx.alerts || []).forEach(function (a) { alert('Script alert: ' + a); });
    (fx.toasts || []).forEach(function (t) { $('ss-out').textContent += '\\nToast: ' + (t.title ? t.title + ': ' : '') + t.message; });
    if (fx.sidebar) { $('sidebar-title').textContent = fx.sidebar.title || 'Sidebar'; $('sidebar-frame').src = fx.sidebar.url; $('sidebar').hidden = false; }
    if (fx.dialog) {
      var d = $('dialog'), fr = $('dialog-frame');
      $('dialog-title').textContent = fx.dialog.title || 'Dialog';
      fr.style.width = Math.min(fx.dialog.width, innerWidth - 40) + 'px'; fr.style.height = Math.min(fx.dialog.height, innerHeight - 120) + 'px';
      fr.src = fx.dialog.url;
      if (d.open) d.close();
      if (fx.dialog.modal) d.showModal(); else d.show();
    }
  }
  function renderMenus(menus) {
    var key = JSON.stringify(menus || []);
    if (key === lastMenus) return; // don't rebuild a menu someone is using
    lastMenus = key;
    var box = clear($('menus'));
    (menus || []).forEach(function (m) {
      var sel = el('select', { 'aria-label': 'Menu ' + m.name });
      sel.appendChild(el('option', { value: '' }, m.name + ' ▾'));
      (function walk(items, prefix) {
        items.forEach(function (it) { if (it.items) walk(it.items, prefix + it.caption + ' › '); else if (!it.separator) sel.appendChild(el('option', { value: it.fn }, prefix + it.caption)); });
      })(m.items, '');
      sel.addEventListener('change', function () { var fn = sel.value; sel.value = ''; if (fn) post('menu', { function: fn }).then(results); });
      box.appendChild(sel);
    });
  }
  function closeSidebar() { $('sidebar').hidden = true; $('sidebar-frame').removeAttribute('src'); }
  function closeDialog() { if ($('dialog').open) $('dialog').close(); $('dialog-frame').removeAttribute('src'); }
  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin) return;
    var m = ev.data || {}, inSidebar = ev.source === $('sidebar-frame').contentWindow;
    if (m.type === 'gas:close') { if (inSidebar) closeSidebar(); else closeDialog(); }
    if (m.type === 'gas:resize' && !inSidebar) {
      if (m.width) $('dialog-frame').style.width = Math.min(m.width, innerWidth - 40) + 'px';
      if (m.height) $('dialog-frame').style.height = Math.min(m.height, innerHeight - 120) + 'px';
    }
    if (m.type === 'gas:effects') { effects(m.effects); if (openSheet) viewSheet(openSheet); refresh(); }
  });
  function setUser(u) { post('identity', { user: u === 'anonymous' ? '' : u }).then(refresh); }
  function refresh() { return fetch('/__gas/api/state').then(function (r) { return r.json(); }).then(function (res) { if (res.ok) render(res.data); }); }
  function refreshWith(res) { if (res && res.ok === false) alert(res.error); return refresh(); }

  $('set-user').addEventListener('click', function () { setUser($('custom').value.trim()); });
  $('new-dep').addEventListener('click', function () { post('deploy', { description: $('desc').value }).then(refreshWith); });
  $('run').addEventListener('click', function () {
    var args; try { args = JSON.parse($('args').value || '[]'); } catch (e) { show($('run-out'), 'Arguments must be a JSON array.'); return; }
    show($('run-out'), 'Running…');
    post('run-function', { function: $('fn').value.trim(), args: args }).then(function (res) { show($('run-out'), res.ok ? res.data.result : 'Error: ' + res.error); refresh(); });
  });
  $('tick').addEventListener('click', function () { post('tick').then(refreshWith); });
  $('advance').addEventListener('click', function () { post('advance', { minutes: Number($('advance-min').value) }).then(refreshWith); });
  $('open-ss').addEventListener('click', function () { post('open').then(results); });
  $('send-form').addEventListener('click', function () {
    var answers; try { answers = JSON.parse($('form-answers').value || '{}'); } catch (e) { show($('ss-out'), 'Answers must be a JSON object.'); return; }
    post('form', { answers: answers }).then(function (res) { if (res.ok && !openSheet) openSheet = 'Form Responses 1'; return results(res); });
  });
  $('sidebar-close').addEventListener('click', closeSidebar);
  $('dialog-close').addEventListener('click', closeDialog);
  $('reset').addEventListener('click', function () { if (confirm('Delete all emulated sheets, properties, triggers and mail? Versions and deployments stay.')) post('reset').then(refreshWith); });
  $('set-prop').addEventListener('click', function () { post('property', { key: $('pk').value.trim(), value: $('pv').value }).then(function (res) { $('pv').value = ''; refreshWith(res); }); });
  $('send-hook').addEventListener('click', function () {
    var target = $('hook-target').value; var q = $('hook-query').value.replace(/^\\?/, '');
    show($('hook-out'), 'Sending…');
    fetch(target + (q ? '?' + q : ''), { method: 'POST', headers: { 'Content-Type': $('hook-type').value }, body: $('hook-body').value })
      .then(function (r) { return r.text().then(function (t) { show($('hook-out'), 'HTTP ' + r.status + ' after redirects: ' + r.url + '\\n\\n' + t); }); })
      .catch(function (e) { show($('hook-out'), 'Failed: ' + e.message); }).then(refresh);
  });
  $('call-api').addEventListener('click', function () {
    var params; try { params = JSON.parse($('api-params').value || '[]'); } catch (e) { show($('api-out'), 'Parameters must be a JSON array.'); return; }
    fetch('/v1/scripts/' + encodeURIComponent($('api-target').value) + ':run', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gas-Local-User': state ? (state.user === '(anonymous)' ? 'anonymous' : state.user) : '' },
      body: JSON.stringify({ function: $('api-fn').value.trim(), parameters: params, devMode: $('api-dev').checked }) })
      .then(function (r) { return r.json().then(function (j) { show($('api-out'), 'HTTP ' + r.status + '\\n' + JSON.stringify(j, null, 2)); }); }).then(refresh);
  });
  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 3000);
})();
</script>
</body>
</html>`;
}
