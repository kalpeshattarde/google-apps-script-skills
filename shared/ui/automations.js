/* AKcelerateHQ automations: a header button (⚡), for admins only, that shows the jobs the app does by itself
   (briefings, reminders, monthly routines) and lets the admin turn each one on or off, choose its time, run it now
   and see what happened last time; with Google's limits for the account and how the app stays within them.
   Shared by every kit app. Edit it only here (shared/ui/automations.js), then run: npm run shared:sync.

   Server side: Automations in shared/kit/core/Triggers.gs (routes automations.list, .save, .run, .scheduler; admin
   only). Every automation runs inside one hourly trigger (runAutomations), so turning more on never uses more of
   Google's 20 triggers per person per app. A page with its own automations screen turns the button off with the
   body attribute data-akc-automations="off".

   Rules for this file:
   - Never write the less-than character, not even in a comment. The page is an Apps Script template (where it
     opens a scriptlet) and the preview builder looks for tags in the page. Compare with the operands swapped.
   - Text from the server goes in as text, never as markup.
   - Nothing is asked of the server until the admin opens the panel. */
(function () {
  'use strict';
  if (window.AKC_AUTOMATIONS) return; // one per page

  var HEADERS = ['.top-header', '.app-header', '.topbar', 'header.top', '.top', 'header'];
  var ACTIONS = '.top-right, .header-actions, .top-actions, .header-right';
  var WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var AUDIENCE = { team: 'For your team', customers: 'Reaches your customers', data: 'Updates your records' };
  var state = { mounted: false, open: false, data: null, busy: false };
  var el = {};

  var CSS = [
    '.akc-auto{position:relative;display:inline-flex;align-items:center;margin-left:8px;flex:0 0 auto}',
    '.akc-auto.akc-floating{position:fixed;top:12px;right:116px;z-index:1000;margin:0}',
    '@media (max-width:640px){.akc-auto.akc-auto-compact{display:none}}', // on a phone: ⚡ Automations in the settings dialog
    '.akc-auto-btn{width:38px;height:38px;border-radius:999px;border:1px solid var(--ak-line,#e3e8f2);background:var(--ak-surface,#fff);' +
      'color:var(--ak-ink,#0b1220);font-size:18px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;' +
      'padding:0;box-shadow:var(--ak-shadow-1,0 1px 2px rgba(16,24,40,.06))}',
    '.akc-auto-btn:hover{border-color:var(--ak-brand-line,#c7d2fe)}',
    '.akc-auto-btn:focus-visible,.akc-auto-dialog :focus-visible{outline:2px solid var(--ak-brand,#4f46e5);outline-offset:2px}',
    '.akc-auto-backdrop{position:fixed;inset:0;z-index:10001;background:rgba(8,12,28,.48);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}',
    '.akc-auto-backdrop[hidden]{display:none}',
    // A page wider than the phone widens this fixed backdrop too: on a phone the dialog keeps to the screen's left edge.
    '@media (max-width:640px){.akc-auto-backdrop{justify-content:flex-start}}',
    '.akc-auto-dialog{width:min(720px,100%,calc(100vw - 24px));background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);border:1px solid var(--ak-line,#e3e8f2);' +
      'border-radius:var(--ak-radius,16px);box-shadow:var(--ak-shadow-3,0 28px 70px -18px rgba(8,12,28,.45));text-align:left;font-size:14px}',
    '.akc-auto-head{display:flex;align-items:center;gap:8px;padding:16px 20px;border-bottom:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-auto-head h2{flex:1;margin:0;font-size:17px}',
    '.akc-auto-x{border:0;background:transparent;color:var(--ak-muted,#64748b);font-size:22px;line-height:1;cursor:pointer;padding:2px 6px}',
    '.akc-auto-body{padding:14px 20px 6px}',
    '.akc-auto-intro{margin:0 0 12px;color:var(--ak-ink-2,#334155)}',
    '.akc-auto-sched{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin-bottom:12px;border-radius:12px;' +
      'background:var(--ak-surface-2,#f6f8fc);border:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-auto-sched.akc-on{border-color:#86efac;background:#f0fdf4;color:#14532d}',
    '.akc-auto-sched span{flex:1;min-width:220px}',
    '.akc-auto-item{border:1px solid var(--ak-line,#e3e8f2);border-radius:12px;padding:10px 12px;margin-bottom:10px}',
    '.akc-auto-item.akc-off{opacity:.72}',
    '.akc-auto-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.akc-auto-top label{font-weight:650;display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;min-width:200px}',
    '.akc-auto-top input[type="checkbox"]{width:18px;height:18px;cursor:pointer}',
    '.akc-auto-chip{font-size:11.5px;font-weight:600;border-radius:999px;padding:2px 9px;background:var(--ak-surface-2,#eef2ff);color:var(--ak-ink-2,#334155)}',
    '.akc-auto-chip.akc-customers{background:#fff1f2;color:#be123c}',
    '.akc-auto-desc{margin:6px 0;color:var(--ak-ink-2,#334155);font-size:13px}',
    '.akc-auto-ctl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}',
    '.akc-auto-ctl select{padding:5px 8px;border:1px solid var(--ak-line-strong,#cbd3e3);border-radius:8px;background:var(--ak-surface,#fff);color:inherit;font:inherit}',
    '.akc-auto-last{flex:1;min-width:180px;color:var(--ak-muted,#64748b);font-size:12.5px}',
    '.akc-auto-last.akc-failed{color:#be123c}',
    '.akc-auto-next{margin-top:4px;color:var(--ak-muted,#64748b);font-size:12.5px}',
    '.akc-auto-run,.akc-auto-sched button,.akc-auto-close{border:1px solid var(--ak-line,#e3e8f2);background:var(--ak-surface,#fff);color:var(--ak-ink,#0b1220);border-radius:999px;padding:5px 12px;cursor:pointer;font:inherit;font-size:13px}',
    '.akc-auto-sched button.akc-primary{border:0;background:var(--ak-brand-strong,#4338ca);color:#fff;font-weight:600}',
    '.akc-auto-run[disabled],.akc-auto-sched button[disabled]{opacity:.6;cursor:default}',
    '.akc-auto-limits{margin:14px 0 4px;padding:12px 14px;border-radius:12px;background:var(--ak-surface-2,#f6f8fc);border:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-auto-limits h3{margin:0 0 8px;font-size:14px}',
    '.akc-auto-limits ul{margin:0;padding-left:18px}',
    '.akc-auto-limits li{margin-bottom:7px;font-size:13px;color:var(--ak-ink-2,#334155)}',
    '.akc-auto-meter{height:6px;border-radius:999px;background:var(--ak-line,#e3e8f2);overflow:hidden;margin-top:4px;max-width:320px}',
    '.akc-auto-meter i{display:block;height:100%;background:var(--ak-brand,#4f46e5)}',
    '.akc-auto-meter.akc-high i{background:#e11d48}',
    '.akc-auto-foot{display:flex;align-items:center;gap:8px;padding:12px 20px 16px;border-top:1px solid var(--ak-line,#e3e8f2)}',
    '.akc-auto-foot span{flex:1;color:var(--ak-muted,#64748b);font-size:13px}'
  ].join('\n');

  /** One server route through the page's google.script.run, as a promise of its data. */
  function run(action, payload) {
    return new Promise(function (resolve, reject) {
      var r = window.google && window.google.script && window.google.script.run;
      if (!r) { reject(new Error('Not connected to the server.')); return; }
      r.withSuccessHandler(function (res) {
        if (res && res.ok) { resolve(res.data); return; }
        reject(new Error((res && res.error && res.error.message) || 'Something went wrong.'));
      }).withFailureHandler(function (err) {
        reject(err instanceof Error ? err : new Error(String(err && err.message || err)));
      }).api(action, payload || {});
    });
  }

  function boot() {
    try {
      var raw = document.body && document.body.getAttribute('data-boot');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function two(n) { return (n > 9 ? '' : '0') + n; }

  function setStatus(text) { el.status.textContent = text || ''; }

  function minutes(ms) { return Math.round((Number(ms) || 0) / 60000); }

  /** "19 Nov, 08:03" from an ISO time, on the viewer's clock (the server records instants). */
  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  function lastLine(a) {
    var l = a.last;
    var m = a.lastManual;
    var newest = l && m ? (m.at > l.at ? m : l) : (l || m);
    if (!newest) return { text: 'Not run yet.', failed: false };
    return { text: 'Last run ' + when(newest.at) + (newest.by === 'manual' ? ' (by hand)' : '') + ': ' + (newest.summary || 'Done'), failed: newest.ok === false };
  }

  function select(options, value, label) {
    var s = node('select');
    s.setAttribute('aria-label', label);
    options.forEach(function (o) {
      var opt = node('option', '', o[1]);
      opt.value = String(o[0]);
      if (String(o[0]) === String(value)) opt.selected = true;
      s.appendChild(opt);
    });
    return s;
  }

  function save(id, change) {
    if (state.busy) return;
    state.busy = true;
    setStatus('Saving…');
    var payload = { id: id };
    Object.keys(change).forEach(function (k) { payload[k] = change[k]; });
    run('automations.save', payload).then(function (data) {
      state.busy = false;
      render(data);
      setStatus(data && data.scheduler && data.scheduler.on ? 'Saved.' : 'Saved. Automations are off: turn them on above to let them run by themselves.');
    }, function (err) {
      state.busy = false;
      setStatus('Not saved. ' + (err && err.message || ''));
      load();
    });
  }

  function runNow(a, button) {
    if (state.busy) return;
    if (a.audience === 'customers' && !window.confirm('Run "' + a.title + '" now? It sends messages to your customers.')) return;
    state.busy = true;
    button.disabled = true;
    setStatus('Running "' + a.title + '"…');
    run('automations.run', { id: a.id }).then(function (res) {
      state.busy = false;
      render(res.list);
      setStatus(a.title + ': ' + ((res.result && res.result.summary) || 'Done'));
    }, function (err) {
      state.busy = false;
      button.disabled = false;
      setStatus('Did not run. ' + (err && err.message || ''));
    });
  }

  function setScheduler(on) {
    if (state.busy) return;
    state.busy = true;
    setStatus(on ? 'Turning automations on…' : 'Pausing automations…');
    run('automations.scheduler', { on: on }).then(function (data) {
      state.busy = false;
      render(data);
      setStatus(on ? 'Automations are on: the app checks every hour for what is due.' : 'Automations are paused.');
    }, function (err) {
      state.busy = false;
      setStatus((err && err.message) || 'That did not work.');
    });
  }

  function timeControls(a, ctl) {
    if (a.schedule === 'weekly') {
      ctl.appendChild(node('span', '', 'Every'));
      var wd = select([1, 2, 3, 4, 5, 6, 7].map(function (d) { return [d, WEEKDAYS[d]]; }), a.day, 'Day of the week');
      wd.addEventListener('change', function () { save(a.id, { day: Number(wd.value) }); });
      ctl.appendChild(wd);
    } else if (a.schedule === 'monthly') {
      ctl.appendChild(node('span', '', 'On day'));
      var days = [];
      for (var d = 1; 28 >= d; d++) days.push([d, String(d)]);
      var md = select(days, a.day, 'Day of the month');
      md.addEventListener('change', function () { save(a.id, { day: Number(md.value) }); });
      ctl.appendChild(md);
    } else {
      ctl.appendChild(node('span', '', 'Every day'));
    }
    ctl.appendChild(node('span', '', 'at'));
    var hours = [];
    for (var h = 0; 23 >= h; h++) hours.push([h, two(h) + ':00']);
    var hs = select(hours, a.hour, 'Hour');
    hs.addEventListener('change', function () { save(a.id, { hour: Number(hs.value) }); });
    ctl.appendChild(hs);
  }

  function item(a) {
    var box = node('div', 'akc-auto-item' + (a.on ? '' : ' akc-off'));
    box.setAttribute('data-automation', a.id);
    var top = node('div', 'akc-auto-top');
    var label = node('label');
    var check = node('input');
    check.type = 'checkbox';
    check.checked = !!a.on;
    check.disabled = !!a.system;
    check.setAttribute('aria-label', 'Run "' + a.title + '" by itself');
    check.addEventListener('change', function () { save(a.id, { on: check.checked }); });
    label.appendChild(check);
    label.appendChild(document.createTextNode(a.title));
    top.appendChild(label);
    top.appendChild(node('span', 'akc-auto-chip' + (a.audience === 'customers' ? ' akc-customers' : ''), AUDIENCE[a.audience] || AUDIENCE.team));
    box.appendChild(top);
    if (a.description) box.appendChild(node('p', 'akc-auto-desc', a.description));

    var ctl = node('div', 'akc-auto-ctl');
    if (a.system || a.schedule === 'hourly') ctl.appendChild(node('span', '', a.when));
    else timeControls(a, ctl);
    var last = lastLine(a);
    ctl.appendChild(node('span', 'akc-auto-last' + (last.failed ? ' akc-failed' : ''), last.text));
    var go = node('button', 'akc-auto-run', 'Run now');
    go.type = 'button';
    go.addEventListener('click', function () { runNow(a, go); });
    ctl.appendChild(go);
    box.appendChild(ctl);
    if (a.next) box.appendChild(node('div', 'akc-auto-next', a.next));
    return box;
  }

  function meter(used, max) {
    var m = node('div', 'akc-auto-meter' + (max && used / max * 100 >= 80 ? ' akc-high' : ''));
    var fill = node('i');
    fill.style.width = Math.min(100, max ? Math.round(used / max * 100) : 0) + '%';
    m.appendChild(fill);
    return m;
  }

  function limits(l) {
    var box = node('div', 'akc-auto-limits');
    box.appendChild(node('h3', '', 'Google\'s limits, and how this app stays within them'));
    var ul = node('ul');
    function li(text, used, max) {
      var x = node('li', '', text);
      if (max) x.appendChild(meter(used, max));
      ul.appendChild(x);
    }
    li('Triggers: ' + l.triggersUsed + ' of ' + l.triggersMax + ' used by this app on your account. Every automation above runs inside one hourly check, so turning more of them on uses no more triggers.', l.triggersUsed, l.triggersMax);
    li('Run time today: this app\'s automations ran ' + minutes(l.runtimeUsedMs) + ' minutes. Google allows ' + (l.gmail ? 'your Gmail account' : 'a free Google account') + ' 90 minutes a day' +
      (l.gmail ? '' : ' (6 hours on Google Workspace)') + ' for all its apps and scripts together. If this app nears 90, automations wait until tomorrow; housekeeping still runs.', minutes(l.runtimeUsedMs), minutes(l.runtimeLimitMs));
    if (l.emailsLeft !== null && l.emailsLeft !== undefined) {
      li('E-mails left today: ' + l.emailsLeft + ' (Google allows about 100 a day on a free account, 1,500 on Google Workspace, for all your apps together). Briefings and reminders sent by e-mail count; notifications inside the app do not. Each person can keep these in the app only: bell, then preferences, "Follow-ups and daily digests".');
    }
    li('One run stops after ' + l.runMaxMinutes + ' minutes. Automations that do not fit run at the next hourly check.');
    li('Times are a window, not a minute: Google runs the hourly check at a minute of its choosing, so an automation set for 08:00 runs between 08:00 and 09:00.');
    li('Good habits: turn on what your team reads; keep monthly jobs at a quiet hour; several AKcelerateHQ apps on one Gmail account share these limits (a Google Workspace account has larger ones).');
    box.appendChild(ul);
    return box;
  }

  function schedulerBanner(data) {
    var s = data.scheduler || {};
    var box = node('div', 'akc-auto-sched' + (s.on ? ' akc-on' : ''));
    var text;
    if (s.on) {
      text = 'Automations are on. The app checks every hour (' + (data.timeZone || 'your time zone') + ' time) for what is due.' +
        (s.lastCheck ? ' Last check: ' + when(s.lastCheck) + '.' : ' The first check runs within the hour.');
    } else if (s.installed) {
      text = 'Automations are paused: nothing below runs by itself (housekeeping still does).';
    } else {
      text = 'Automations are not running yet: the hourly check is not set up for this app. Turning them on sets it up (it uses 1 of Google\'s 20 triggers).';
    }
    box.appendChild(node('span', '', text));
    var toggle = node('button', s.on ? '' : 'akc-primary', s.on ? 'Pause all' : 'Turn on');
    toggle.type = 'button';
    toggle.addEventListener('click', function () { setScheduler(!s.on); });
    box.appendChild(toggle);
    return box;
  }

  function render(data) {
    if (!data) return;
    state.data = data;
    el.list.replaceChildren();
    el.list.appendChild(schedulerBanner(data));
    (data.automations || []).forEach(function (a) { el.list.appendChild(item(a)); });
    if (data.limits) el.list.appendChild(limits(data.limits));
  }

  function load() {
    setStatus('Loading…');
    return run('automations.list').then(function (data) {
      if (!state.open) return;
      render(data);
      setStatus('');
    }, function (err) {
      setStatus('Could not load the automations. ' + (err && err.message || ''));
    });
  }

  function open() {
    if (!state.mounted || state.open) return;
    state.open = true;
    el.backdrop.hidden = false;
    el.btn.setAttribute('aria-expanded', 'true');
    load();
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    el.backdrop.hidden = true;
    el.btn.setAttribute('aria-expanded', 'false');
    el.btn.focus();
  }

  function mount() {
    if (state.mounted) return;
    if (!document.getElementById('akc-automations-style')) {
      var style = node('style', '', CSS);
      style.id = 'akc-automations-style';
      document.head.appendChild(style);
    }
    var host = null;
    for (var i = 0; HEADERS.length > i && !host; i++) host = document.querySelector(HEADERS[i]);
    // On a phone the header has no room for another button: with the shared settings on this page, ⚡ moves into
    // the settings dialog (shared/ui/settings.js reads window.AKC_SETTINGS_LINKS when it opens).
    var viaSettings = document.body.getAttribute('data-akc-settings') !== 'off';
    if (viaSettings) {
      window.AKC_SETTINGS_LINKS = window.AKC_SETTINGS_LINKS || [];
      window.AKC_SETTINGS_LINKS.push({ label: '⚡ Automations', title: 'What the app does by itself', onClick: open });
    }
    var wrap = node('div', 'akc-auto' + (host ? '' : ' akc-floating') + (viaSettings ? ' akc-auto-compact' : ''));
    wrap.id = 'akc-automations-ui'; // not 'akc-automations': that is the id of this script's own block in the page
    el.btn = node('button', 'akc-auto-btn', '⚡');
    el.btn.type = 'button';
    el.btn.title = 'Automations';
    el.btn.setAttribute('aria-label', 'Automations');
    el.btn.setAttribute('aria-haspopup', 'dialog');
    el.btn.setAttribute('aria-expanded', 'false');
    wrap.appendChild(el.btn);
    var parent = host ? (host.querySelector(ACTIONS) || host) : document.body;
    var before = document.getElementById('akc-settings-ui') || document.getElementById('akc-inbox-ui');
    if (before && before.parentNode === parent) parent.insertBefore(wrap, before);
    else parent.appendChild(wrap);

    el.backdrop = node('div', 'akc-auto-backdrop');
    el.backdrop.hidden = true;
    var dialog = node('div', 'akc-auto-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'akc-automations-title');
    var head = node('div', 'akc-auto-head');
    var title = node('h2', '', 'Automations');
    title.id = 'akc-automations-title';
    var x = node('button', 'akc-auto-x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', close);
    head.appendChild(title);
    head.appendChild(x);
    var body = node('div', 'akc-auto-body');
    body.appendChild(node('p', 'akc-auto-intro', 'What this app does by itself: briefings for your team, reminders, monthly routines. Choose which ones run, and when. Ones that reach your customers stay off until you turn them on.'));
    el.list = node('div');
    body.appendChild(el.list);
    var foot = node('div', 'akc-auto-foot');
    el.status = node('span');
    el.status.setAttribute('aria-live', 'polite');
    var done = node('button', 'akc-auto-close', 'Close');
    done.type = 'button';
    done.addEventListener('click', close);
    foot.appendChild(el.status);
    foot.appendChild(done);
    dialog.appendChild(head);
    dialog.appendChild(body);
    dialog.appendChild(foot);
    el.backdrop.appendChild(dialog);
    document.body.appendChild(el.backdrop);

    el.btn.addEventListener('click', open);
    el.backdrop.addEventListener('mousedown', function (e) { if (e.target === el.backdrop) close(); });
    document.addEventListener('keydown', function (e) { if (state.open && e.key === 'Escape') close(); });
    state.mounted = true;
  }

  function start() {
    if (document.body && document.body.getAttribute('data-akc-automations') === 'off') return; // the page has its own screen
    var b = boot();
    var who = b ? Promise.resolve(b.user || null) : run('session.get').then(null, function () { return null; });
    who.then(function (user) { if (user && user.role === 'admin') mount(); });
  }

  window.AKC_AUTOMATIONS = {
    open: open,
    close: close,
    status: function () { return { mounted: state.mounted, open: state.open, loaded: !!state.data }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
