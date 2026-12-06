/* ==========================================================================
   MOCK ONLY — never ship this file to Apps Script.

   MockServer stands in for google.script.run.api(action, payload) so mockups
   run from file:// with realistic latency, errors and empty states. Routes
   registered here map 1:1 to routes in templates/backend/Api.gs (or
   templates/data/AppRoutes.gs). Like real google.script.run, a Date anywhere
   in a return value is a failure — return ISO strings instead.

   The dev bar labels every page as a static mockup and holds the
   implementation notes from <script type="application/json" id="gas-notes">.
   ========================================================================== */
(function (global) {
  'use strict';

  // ------------------------------------------------------------ seeded data
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
  }
  const FIRST = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Ananya', 'Vikram', 'Isha', 'Arjun', 'Sana', 'Neel', 'Priya', 'Dev', 'Tara', 'Kiran', 'Zoya', 'Rahul', 'Leela', 'Omar', 'Nisha', 'Samir', 'Riya', 'Farhan', 'Asha'];
  const LAST = ['Sharma', 'Iyer', 'Mehta', 'Kapoor', 'Nair', 'Rao', 'Desai', 'Khan', 'Gupta', 'Bose', 'Menon', 'Singh', 'Patel', 'Joshi', 'Das', 'Pillai', 'Verma', 'Chopra'];
  const CITIES = ['Mumbai', 'Pune', 'Bengaluru', 'Delhi', 'Hyderabad', 'Chennai', 'Kolkata', 'Jaipur', 'Ahmedabad', 'Kochi'];
  const COMPANIES = ['Lotus Studio', 'Northwind Clinic', 'Banyan Labs', 'Saffron Foods', 'Peak Fitness', 'Indigo Learning', 'Monsoon Travel', 'Cedar Dental', 'Orbit Retail', 'Tulsi Wellness'];

  const MockData = {
    /** Sample company branding (production: boot.brand from Branding.gs). Fictional; tax id is a placeholder. */
    brand: {
      appName: 'Kit Studio', companyName: 'Kit Wellness', companyAddress: '12 Sample Road, Pune 411001',
      taxId: 'GSTIN 00XXXXX0000X0X0 (sample)', supportEmail: 'hello@example.com',
      locale: 'en-IN', currency: 'INR', color: '#0f766e', themePreset: 'normal-corporate', logoUrl: '', logo: ''
    },
    rng: rng,
    pick: function (r, arr) { return arr[Math.floor(r() * arr.length)]; },
    int: function (r, min, max) { return Math.floor(min + r() * (max - min + 1)); },
    /** Fake people with example.com emails and 555-style numbers (never real). */
    people: function (n, seed) {
      const r = rng(seed || 7);
      return Array.from({ length: n }, function (_, i) {
        const first = MockData.pick(r, FIRST), last = MockData.pick(r, LAST);
        return {
          id: 'c' + String(i + 1).padStart(4, '0'),
          name: first + ' ' + last,
          email: (first + '.' + last + (i % 7 === 0 ? i : '')).toLowerCase() + '@example.com',
          phone: '9100000' + String(10000 + Math.floor(r() * 89999)), // +91 00000 xxxxx: invalid on purpose, never a real number
          city: MockData.pick(r, CITIES),
          company: MockData.pick(r, COMPANIES)
        };
      });
    },
    companies: COMPANIES,
    cities: CITIES,
    /** ISO date `days` from today (negative = past). */
    day: function (days, hour) {
      const d = new Date();
      d.setHours(hour === undefined ? 10 : hour, 0, 0, 0);
      d.setDate(d.getDate() + days);
      return d.toISOString();
    }
  };

  // ------------------------------------------------------------ server
  // role: who the mock answers records.schema/options for (a page's MOCK block may change it to show a viewer).
  const settings = { latency: 450, failNext: false, empty: false, role: 'admin' };
  const routes = {};

  function containsDate(v, depth) {
    if (v instanceof Date) return true;
    if (!v || typeof v !== 'object' || depth > 8) return false;
    return Object.keys(v).some(function (k) { return containsDate(v[k], (depth || 0) + 1); });
  }

  const MockServer = {
    settings: settings,
    routes: function (map) { Object.keys(map).forEach(function (k) { routes[k] = map[k]; }); },
    list: function () { return Object.keys(routes); },
    /**
     * Same envelope as Api.gs: { ok, data } | { ok:false, error:{code,message,details} }.
     * `token` = api()'s third argument (password sign-in); routes see it as flags.token.
     */
    handle: function (action, payload, token) {
      return new Promise(function (resolve) {
        const jitter = settings.latency ? Math.round(settings.latency * (0.6 + Math.random() * 0.8)) : 0;
        setTimeout(function () {
          if (settings.failNext) {
            settings.failNext = false;
            DevBar.sync();
            return resolve({ ok: false, error: { code: 'UPSTREAM', message: 'Simulated server error (toggle in the mock bar). In Apps Script this would be a thrown error or a failed external call.', details: null } });
          }
          const fn = routes[action];
          if (!fn) return resolve({ ok: false, error: { code: 'NOT_FOUND', message: 'Unknown action "' + action + '" (no mock route).', details: null } });
          try {
            const data = fn(JSON.parse(JSON.stringify(payload || {})), { empty: settings.empty, token: token || '' });
            if (containsDate(data)) {
              return resolve({ ok: false, error: { code: 'SERIALIZATION', message: 'Mock route returned a Date. google.script.run cannot return Date objects — return ISO strings (toClientSafe_).', details: null } });
            }
            resolve({ ok: true, data: data === undefined ? null : JSON.parse(JSON.stringify(data)) });
          } catch (err) {
            resolve({ ok: false, error: { code: err.code || 'INTERNAL', message: err.message || String(err), details: err.details || null } });
          }
        }, jitter);
      });
    },
    /** Throw this from a route to return a structured error. */
    error: function (code, message, details) {
      const e = new Error(message);
      e.code = code; e.details = details || null;
      return e;
    },
    /**
     * Demo-only choices that change what the "server" sends (a layout, the person's role), shown as a
     * row of links under the dev bar. Each link reloads this mockup with ?name=value and keeps the other
     * choices (in the single-file bundle, its link bridge passes the query in as window.KIT_QUERY).
     * defs: [{ name, label, options: [[value, text], …] }]; the first option is the default.
     * Returns { name: chosen value } — call it from the MOCK block, before the page logic reads boot data.
     */
    switches: function (defs) {
      const query = function () { return new URLSearchParams(global.KIT_QUERY || location.search); };
      const chosen = {};
      defs.forEach(function (d) {
        const v = query().get(d.name);
        chosen[d.name] = d.options.some(function (o) { return o[0] === v; }) ? v : d.options[0][0];
      });
      const bar = document.createElement('div');
      bar.className = 'mock-switches no-print';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Mockup choices');
      defs.forEach(function (d) {
        const group = document.createElement('span');
        group.appendChild(document.createTextNode(d.label + ': '));
        d.options.forEach(function (o, i) {
          if (i) group.appendChild(document.createTextNode(' · '));
          const q = query();
          q.set(d.name, o[0]);
          // A mockup opened from a Blob (bundle's "new tab") can't take a query: show the choice as text.
          const el = document.createElement(location.protocol === 'blob:' ? 'span' : 'a');
          if (el.tagName === 'A') { el.href = '?' + q.toString(); el.target = '_self'; }
          el.textContent = o[1];
          if (chosen[d.name] === o[0]) el.setAttribute('aria-current', 'true');
          group.appendChild(el);
        });
        bar.appendChild(group);
      });
      const place = function () { const dev = document.querySelector('.devbar'); document.body.insertBefore(bar, dev ? dev.nextSibling : document.body.firstChild); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(place, 0); }); else place();
      return chosen;
    },
    /**
     * Navigates to another mockup (relative href) by clicking a real link, so
     * the standalone bundle's link bridge can route it inside its frame.
     */
    navigate: function (href) {
      const a = document.createElement('a');
      a.href = href;
      a.hidden = true;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  // ------------------------------------------------------------ tables
  /*
   * MockServer.table(name, def) registers the generic records.* routes from
   * Api.gs for an in-memory table, with the same query semantics as Db.query
   * (search, filters {value | [values] | {gte,lte,gt,lt,eq,ne,contains}},
   * sort, page/pageSize) and the same error codes as Validate/Db.
   * def: { key, rows, fields: { name: { type, required, unique, values, max } },
   *        searchable, softDelete, idPrefix }
   */
  const tables = {};
  let seq = 1000;
  function nowIso() { return new Date().toISOString(); }
  function tableFor(p) {
    const t = tables[p.table];
    if (!t) throw MockServer.error('NOT_FOUND', 'Unknown table.');
    return t;
  }
  function visible(t, includeArchived) {
    return t.rows.filter(function (r) { return includeArchived || !r.archivedAt; });
  }
  function norm(v, type) {
    if (v === null || v === undefined || v === '') return null;
    if (type === 'date' || type === 'datetime') { const d = new Date(v); return isNaN(d.getTime()) ? null : d.getTime(); }
    if (type === 'number' || type === 'integer' || type === 'money' || typeof v === 'number') { const n = Number(v); return isFinite(n) ? n : null; }
    if (type === 'boolean' || typeof v === 'boolean') return v === true || v === 'true';
    return String(v).toLowerCase();
  }
  function matches(value, cond, type) {
    const left = norm(value, type);
    if (Array.isArray(cond)) return cond.map(function (c) { return norm(c, type); }).indexOf(left) !== -1;
    if (cond && typeof cond === 'object') {
      if ('eq' in cond && left !== norm(cond.eq, type)) return false;
      if ('ne' in cond && left === norm(cond.ne, type)) return false;
      if ('gt' in cond && !(left !== null && left > norm(cond.gt, type))) return false;
      if ('gte' in cond && !(left !== null && left >= norm(cond.gte, type))) return false;
      if ('lt' in cond && !(left !== null && left < norm(cond.lt, type))) return false;
      if ('lte' in cond && !(left !== null && left <= norm(cond.lte, type))) return false;
      if ('contains' in cond && String(left === null ? '' : left).indexOf(String(cond.contains).toLowerCase()) === -1) return false;
      return true;
    }
    return left === norm(cond, type);
  }
  function validate(t, input, mode) {
    const out = {}, errors = {};
    Object.keys(t.def.fields).forEach(function (f) {
      const fd = t.def.fields[f];
      if (fd.readOnly || fd.auto || f === t.def.key) return;
      const has = Object.prototype.hasOwnProperty.call(input || {}, f);
      if (!has) {
        if (mode === 'create' && fd.default !== undefined) out[f] = fd.default;
        else if (mode === 'create' && fd.required) errors[f] = 'Required.';
        return;
      }
      let v = input[f];
      const empty = v === null || v === undefined || String(v).trim() === '';
      if (empty) { if (fd.required) errors[f] = 'Required.'; else out[f] = fd.type === 'number' || fd.type === 'money' || fd.type === 'integer' ? null : ''; return; }
      if (fd.type === 'email') { v = String(v).trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { errors[f] = 'Enter a valid email address.'; return; } }
      if (fd.type === 'phone') { v = String(v).replace(/\D/g, ''); if (v.length === 10) v = '91' + v; if (v.length < 8 || v.length > 15) { errors[f] = 'Enter a valid phone number with country code.'; return; } }
      if (fd.type === 'enum' && (fd.values || []).indexOf(String(v)) === -1) { errors[f] = 'Choose one of: ' + fd.values.join(', ') + '.'; return; }
      if (fd.type === 'ref' && tables[fd.ref] && !visible(tables[fd.ref]).some(function (r) { return String(r[tables[fd.ref].def.key]) === String(v); })) { errors[f] = 'Choose an existing ' + fd.ref + ' record.'; return; }
      if (fd.type === 'number' || fd.type === 'money' || fd.type === 'integer') {
        v = Number(v);
        if (!isFinite(v)) { errors[f] = 'Enter a number.'; return; }
        if (fd.min !== undefined && v < fd.min) { errors[f] = 'Must be ≥ ' + fd.min + '.'; return; }
        if (fd.type === 'integer' && Math.floor(v) !== v) { errors[f] = 'Enter a whole number.'; return; }
      }
      if ((fd.type === 'string' || fd.type === 'text' || !fd.type) && typeof v === 'string') {
        v = v.trim();
        if (v.length > (fd.max || 500)) { errors[f] = 'Must be at most ' + (fd.max || 500) + ' characters.'; return; }
      }
      out[f] = v;
    });
    if (Object.keys(errors).length) throw MockServer.error('VALIDATION', 'Please fix the highlighted fields.', errors);
    return out;
  }
  function assertUnique(t, rec, ignoreKey) {
    const errors = {};
    Object.keys(t.def.fields).forEach(function (f) {
      if (!t.def.fields[f].unique || rec[f] === undefined || rec[f] === '' || rec[f] === null) return;
      const clash = t.rows.some(function (r) { return r[t.def.key] !== ignoreKey && !r.archivedAt && String(r[f]).toLowerCase() === String(rec[f]).toLowerCase(); });
      if (clash) errors[f] = 'Already exists.';
    });
    if (Object.keys(errors).length) throw MockServer.error('VALIDATION', 'Duplicate value.', errors);
  }
  function find(t, id) {
    const r = t.rows.find(function (x) { return String(x[t.def.key]) === String(id) && !x.archivedAt; });
    if (!r) throw MockServer.error('NOT_FOUND', 'Record not found.');
    return r;
  }
  function csv(fields, rows) {
    const cell = function (v) {
      let s = v === null || v === undefined ? '' : String(v);
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [fields.map(cell).join(',')].concat(rows.map(function (r) { return fields.map(function (f) { return cell(r[f]); }).join(','); })).join('\r\n');
  }
  function query(t, q) {
    let rows = visible(t, q.includeArchived);
    const term = String(q.search || '').trim().toLowerCase();
    if (term) {
      const fields = t.def.searchable || Object.keys(t.def.fields);
      rows = rows.filter(function (r) { return fields.some(function (f) { return String(r[f] === null || r[f] === undefined ? '' : r[f]).toLowerCase().indexOf(term) !== -1; }); });
    }
    const filters = q.filters || {};
    Object.keys(filters).forEach(function (f) {
      if (!t.def.fields[f] && f !== t.def.key) throw MockServer.error('VALIDATION', 'Unknown filter field "' + f + '".');
      const type = (t.def.fields[f] || {}).type;
      rows = rows.filter(function (r) { return matches(r[f], filters[f], type); });
    });
    if (q.sort && q.sort.field) {
      const dir = q.sort.dir === 'desc' ? -1 : 1, f = q.sort.field, type = (t.def.fields[f] || {}).type;
      rows = rows.slice().sort(function (a, b) {
        const x = norm(a[f], type), y = norm(b[f], type);
        if (x === null && y === null) return 0;
        if (x === null) return 1;
        if (y === null) return -1;
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir;
      });
    }
    const total = rows.length;
    const pageSize = Math.min(Math.max(parseInt(q.pageSize, 10) || 25, 1), 500);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(parseInt(q.page, 10) || 1, 1), pages);
    return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: total, page: page, pageSize: pageSize, pages: pages };
  }

  /** The field that names a record, chosen as Db.titleField_ does: def.title, else name/title, else the first string field. */
  function titleField(t) {
    const f = t.def.fields;
    const text = Object.keys(f).filter(function (n) { return f[n].type === 'string' && !f[n].hidden; });
    if (t.def.title && f[t.def.title] && !f[t.def.title].hidden) return t.def.title;
    return text.filter(function (n) { return n === 'name' || n === 'title'; })[0] || text[0] || t.def.key;
  }
  /** Whether MockServer.settings.role may do `op` on the table: def.access, else viewers read, editors write, admins delete. */
  function may(t, op) {
    const ranks = ['none', 'customer', 'viewer', 'editor', 'admin'];
    const needed = (t.def.access || {})[op] || { read: 'viewer', write: 'editor', delete: 'admin' }[op];
    return ranks.indexOf(settings.role) >= ranks.indexOf(needed);
  }

  MockServer.table = function (name, def) {
    tables[name] = { def: Object.assign({ key: 'id', idPrefix: name.charAt(0).toLowerCase() }, def), rows: (def.rows || []).map(function (r) { return Object.assign({}, r); }) };
    return tables[name];
  };
  MockServer.tableRows = function (name) { return tables[name] ? tables[name].rows : []; };
  MockServer.clientErrors = []; // what UI.errors reported on this page (tests read it)
  MockServer.routes({
    // UI.errors (ui.js) reports page errors nobody handled; the real route writes them to the log (Api.gs).
    'client.error': function (p) { MockServer.clientErrors.push(p); return { logged: true }; },
    'records.list': function (p, flags) {
      const t = tableFor(p);
      if (flags.empty) return { rows: [], total: 0, page: 1, pageSize: (p.query && p.query.pageSize) || 25, pages: 1 };
      return query(t, p.query || {});
    },
    'records.get': function (p) { return find(tableFor(p), p.id); },
    'records.create': function (p) {
      const t = tableFor(p);
      const clean = validate(t, p.record, 'create');
      assertUnique(t, clean, null);
      const rec = Object.assign({}, clean);
      rec[t.def.key] = t.def.idPrefix + (++seq);
      rec.createdAt = rec.updatedAt = nowIso();
      if (t.def.beforeCreate) t.def.beforeCreate(rec);
      t.rows.unshift(rec);
      return rec;
    },
    'records.update': function (p) {
      const t = tableFor(p);
      const rec = find(t, p.id);
      if (p.expectedUpdatedAt && rec.updatedAt && p.expectedUpdatedAt !== rec.updatedAt) {
        throw MockServer.error('CONFLICT', 'Someone else changed this record. Reload it and try again.', { current: rec });
      }
      const clean = validate(t, p.patch, 'update');
      assertUnique(t, Object.assign({}, rec, clean), rec[t.def.key]);
      Object.assign(rec, clean, { updatedAt: nowIso() });
      return rec;
    },
    'records.delete': function (p) {
      const t = tableFor(p);
      const rec = find(t, p.id);
      if (t.def.softDelete !== false) rec.archivedAt = nowIso();
      else t.rows.splice(t.rows.indexOf(rec), 1);
      return { id: p.id, archived: t.def.softDelete !== false };
    },
    'records.bulkUpdate': function (p) {
      const t = tableFor(p);
      if (!Array.isArray(p.ids) || !p.ids.length) throw MockServer.error('VALIDATION', 'Select at least one record.');
      const clean = validate(t, p.patch, 'update');
      let n = 0;
      p.ids.forEach(function (id) { const r = t.rows.find(function (x) { return String(x[t.def.key]) === String(id) && !x.archivedAt; }); if (r) { Object.assign(r, clean, { updatedAt: nowIso() }); n++; } });
      return { updated: n, ids: p.ids };
    },
    'records.bulkDelete': function (p) {
      const t = tableFor(p);
      if (!Array.isArray(p.ids) || !p.ids.length) throw MockServer.error('VALIDATION', 'Select at least one record.');
      let n = 0;
      p.ids.forEach(function (id) { const r = t.rows.find(function (x) { return String(x[t.def.key]) === String(id) && !x.archivedAt; }); if (r) { r.archivedAt = nowIso(); n++; } });
      return { removed: n, archived: true };
    },
    // A table's fields and what this person may do (Db.describe), for pages built from the schema (RecordsPage.html).
    'records.schema': function (p) {
      const t = tableFor(p);
      if (!may(t, 'read')) throw MockServer.error('FORBIDDEN', 'You do not have permission to read ' + p.table + '.');
      const fields = Object.keys(t.def.fields).filter(function (f) { return !t.def.fields[f].hidden; }).map(function (f) {
        const d = t.def.fields[f], x = { name: f, type: d.type || 'string' };
        if (d.required) x.required = true;
        if (d.unique) x.unique = true;
        if (d.readOnly || d.auto || d.type === 'id' || d.type === 'autonumber') x.readOnly = true;
        if (d.values) x.values = d.values.slice();
        if (typeof d.min === 'number') x.min = d.min;
        if (typeof d.max === 'number') x.max = d.max;
        if (d.default !== undefined) x.default = d.default;
        ['label', 'help', 'example'].forEach(function (k) { if (typeof d[k] === 'string' && d[k]) x[k] = d[k]; });
        if (d.list) x.list = true;
        if (d.type === 'ref' && d.ref) x.ref = d.ref;
        return x;
      });
      return { table: p.table, key: t.def.key, title: titleField(t), fields: fields, searchable: (t.def.searchable || []).slice(), scope: 'all',
        canWrite: may(t, 'write'), canDelete: may(t, 'delete'), archives: t.def.softDelete !== false };
    },
    // Records as { id, label } for a picker, or to show links by name (Db.options): { table, ids } or { table, search, limit }.
    'records.options': function (p) {
      const t = tableFor(p);
      if (!may(t, 'read')) throw MockServer.error('FORBIDDEN', 'You do not have permission to read ' + p.table + '.');
      const title = titleField(t), key = t.def.key;
      const label = function (r) { const v = r[title]; return v === null || v === undefined || v === '' ? String(r[key]) : String(v); };
      let list = visible(t), more = false;
      if (Array.isArray(p.ids)) {
        const want = {};
        p.ids.slice(0, 200).forEach(function (id) { want[String(id)] = true; });
        list = list.filter(function (r) { return want[String(r[key])]; });
      } else {
        const term = String(p.search || '').trim().toLowerCase();
        const limit = Math.max(1, Math.min(200, Math.floor(Number(p.limit)) || 50));
        list = (term ? list.filter(function (r) { return label(r).toLowerCase().indexOf(term) !== -1; }) : list.slice()).sort(function (a, b) { return label(a).localeCompare(label(b)); });
        more = list.length > limit;
        list = list.slice(0, limit);
      }
      return { title: title, items: list.map(function (r) { return { id: String(r[key]), label: label(r).slice(0, 120) }; }), more: more };
    },
    'records.export': function (p) {
      const t = tableFor(p);
      const res = query(t, Object.assign({}, p.query || {}, { page: 1, pageSize: 500 }));
      const fields = [t.def.key].concat(Object.keys(t.def.fields).filter(function (f) { return f !== t.def.key && !t.def.fields[f].hidden; }));
      return { filename: p.table + '-export.csv', csv: csv(fields, res.rows), truncated: res.total > res.rows.length };
    }
  });

  // ------------------------------------------------------------ dev bar
  const CSS = [
    '.devbar{position:sticky;top:0;z-index:95;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 12px;background:#1f2430;color:#e7eaf0;font:12px/1.4 var(--font);border-bottom:1px solid #000}',
    '.devbar .mock-badge{display:inline-flex;align-items:center;gap:6px;padding:2px 8px;border-radius:999px;background:#fbbf24;color:#1f1300;font-weight:700;letter-spacing:.02em}',
    '.devbar label{display:inline-flex;align-items:center;gap:4px;color:#c8cdd6}',
    '.devbar select,.devbar button{height:24px;border-radius:5px;border:1px solid #3b4252;background:#2a303d;color:#e7eaf0;font:12px var(--font);padding:0 8px;cursor:pointer}',
    '.devbar button[aria-pressed="true"]{background:#fbbf24;color:#1f1300;border-color:#fbbf24}',
    '.devbar .spacer{flex:1}',
    '.devbar a{color:#9ecbff}',
    '.mock-switches{display:flex;flex-wrap:wrap;gap:4px 18px;padding:5px 12px;background:#2a303d;color:#c8cdd6;font:12px/1.5 var(--font);border-bottom:1px solid #000}',
    '.mock-switches a{color:#9ecbff}.mock-switches [aria-current="true"]{color:#fbbf24;font-weight:700;text-decoration:none}',
    '.notes h3{margin:16px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--text-3)}',
    '.notes ul{margin:0;padding-left:18px}.notes li{margin:3px 0}.notes code{background:var(--surface-2);padding:1px 4px;border-radius:4px}',
    '@media (max-width:640px){.devbar .opt-label{display:none}}'
  ].join('\n');

  function readNotes() {
    const n = document.getElementById('gas-notes');
    if (!n) return null;
    try { return JSON.parse(n.textContent); } catch (e) { return { title: 'Notes unavailable', summary: 'gas-notes JSON is invalid: ' + e.message }; }
  }

  function openNotes() {
    const notes = readNotes();
    if (!notes || !global.UI) return;
    const h = global.UI.h;
    const section = function (title, items, code) {
      if (!items || !items.length) return null;
      return [h('h3', null, title), h('ul', null, items.map(function (it) { return h('li', null, code ? h('code', null, it) : it); }))];
    };
    const body = h('div', { class: 'notes' },
      h('p', { class: 'text-2' }, notes.summary || ''),
      h('div', { class: 'alert alert-warning', style: { margin: '8px 0' } }, h('span', { class: 'alert-icon' }, '!'),
        h('span', null, 'This page is a static browser mockup. Data is generated in the browser; nothing is sent to Google. The notes below list what the real Apps Script implementation needs.')),
      section('Where it runs', notes.contexts),
      section('Apps Script services', notes.services),
      section('Server functions (Api.gs routes)', notes.server, true),
      section('Client techniques', notes.client),
      section('Files', notes.files, true),
      section('Make it production-ready', notes.production),
      section('Limits & risks', notes.limits),
      notes.catalogId ? h('p', { style: { marginTop: '16px' } }, h('a', { href: relRoot() + 'previews/component-details.html?id=' + encodeURIComponent(notes.catalogId) }, 'Open in the component catalog →')) : null
    );
    global.UI.drawer({ title: notes.title || 'Implementation notes', body: body, width: 520 });
  }

  function relRoot() {
    // mockups/<folder>/<file>.html → ../../
    return document.querySelector('meta[name="kit-root"]') ? document.querySelector('meta[name="kit-root"]').content : '../../';
  }

  const DevBar = {
    el: null,
    mount: function () {
      if (this.el || new URLSearchParams(location.search).get('devbar') === '0') return;
      const style = document.createElement('style');
      style.textContent = CSS;
      document.head.appendChild(style);
      const bar = document.createElement('div');
      bar.className = 'devbar no-print';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Mockup controls');
      const badge = document.createElement('span');
      badge.className = 'mock-badge';
      badge.textContent = 'STATIC MOCKUP';
      badge.title = 'Runs in the browser with simulated data. No Apps Script connection.';
      bar.appendChild(badge);
      const hint = document.createElement('span');
      hint.className = 'opt-label';
      hint.textContent = 'simulated data · no Google connection';
      bar.appendChild(hint);
      bar.appendChild(Object.assign(document.createElement('span'), { className: 'spacer' }));

      const latency = document.createElement('select');
      latency.setAttribute('aria-label', 'Simulated latency');
      [['0', 'Instant'], ['450', '~0.5 s'], ['1500', '~1.5 s'], ['3500', '~3.5 s']].forEach(function (o) {
        const opt = document.createElement('option'); opt.value = o[0]; opt.textContent = 'Latency ' + o[1]; latency.appendChild(opt);
      });
      latency.value = String(settings.latency);
      latency.addEventListener('change', function () { settings.latency = Number(latency.value); });
      bar.appendChild(latency);

      const fail = document.createElement('button');
      fail.type = 'button'; fail.textContent = 'Fail next call'; fail.setAttribute('aria-pressed', 'false');
      fail.addEventListener('click', function () { settings.failNext = !settings.failNext; DevBar.sync(); });
      bar.appendChild(fail);

      const empty = document.createElement('button');
      empty.type = 'button'; empty.textContent = 'Empty data'; empty.setAttribute('aria-pressed', 'false');
      empty.addEventListener('click', function () {
        settings.empty = !settings.empty; DevBar.sync();
        document.dispatchEvent(new CustomEvent('mock:reload'));
      });
      bar.appendChild(empty);

      const theme = document.createElement('button');
      theme.type = 'button';
      const syncTheme = function () { theme.textContent = 'Theme: ' + (global.UI ? global.UI.theme.get() : 'system'); };
      theme.addEventListener('click', function () { if (global.UI) global.UI.theme.cycle(); syncTheme(); });
      syncTheme();
      bar.appendChild(theme);

      const preset = document.createElement('select');
      preset.setAttribute('aria-label', 'Theme preset');
      const presets = [
        ['', 'Preset: Default (Kit)'],
        ['normal-corporate', '1. Corporate'],
        ['modern-saas', '2. SaaS'],
        ['emerald-botanical', '3. Botanical'],
        ['sunset-agency', '4. Agency'],
        ['aurora-executive', '5. Aurora'],
        ['obsidian-glass', '6. Obsidian (Dark)'],
        ['champagne-gold', '7. Gold (Dark)'],
        ['neo-brutalist', '8. Brutalist (Light)'],
        ['cyber-hud', '9. Cyber HUD (Dark)'],
        ['claymorphic', '10. Clay (Light)'],
        ['imperial-velvet', '11. Velvet (Dark)'],
        ['court-executive', '12. Court'],
        ['royal-saffron', '13. Saffron'],
        ['studio-aperture', '14. Studio'],
        ['rose-wellness', '15. Rose'],
        ['turbo-carbon', '16. Turbo (Dark)']
      ];
      presets.forEach(function (p) {
        const opt = document.createElement('option');
        opt.value = p[0];
        opt.textContent = p[1];
        preset.appendChild(opt);
      });
      const currentPreset = document.documentElement.getAttribute('data-theme-preset') || '';
      preset.value = currentPreset;
      preset.addEventListener('change', function () {
        if (preset.value) {
          document.documentElement.setAttribute('data-theme-preset', preset.value);
        } else {
          document.documentElement.removeAttribute('data-theme-preset');
        }
      });
      bar.appendChild(preset);

      if (readNotes()) {
        const notes = document.createElement('button');
        notes.type = 'button'; notes.textContent = 'Implementation notes';
        notes.addEventListener('click', openNotes);
        bar.appendChild(notes);
      }
      const back = document.createElement('a');
      back.href = relRoot() + 'previews/index.html';
      back.textContent = 'Catalog';
      bar.appendChild(back);

      document.body.insertBefore(bar, document.body.firstChild);
      this.el = bar; this.fail = fail; this.empty = empty;
    },
    sync: function () {
      if (!this.el) return;
      this.fail.setAttribute('aria-pressed', String(settings.failNext));
      this.empty.setAttribute('aria-pressed', String(settings.empty));
    }
  };

  global.MockServer = MockServer;
  global.MockData = MockData;
  global.MockDevBar = DevBar;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { DevBar.mount(); });
  else DevBar.mount();
})(window);
