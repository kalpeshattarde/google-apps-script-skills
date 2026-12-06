#!/usr/bin/env node
/**
 * Lead Finder — a local web app over the IndiaMart export (about 2M leads) for picking the best leads and adding
 * them to the cold email campaign with IndiaMart-specific copy.
 *
 *   npm run finder        →  http://localhost:4500   (only reachable from this PC)
 *
 * Settings live in lead-finder/config.json (git-ignored): { "dataDir": "...IndiaMart 4 Cr", "dashboardLink": "..." }.
 * "Add to campaign" uses the private dashboard link (from the Sheet menu: 🔗 Dashboard Link) to write the leads
 * straight into the live Master Leads sheet.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const finder = require('./lib/finder');

const ROOT = path.join(__dirname, '..');
const MAX_BODY = 5 * 1024 * 1024;

function createApp(options) {
  const opts = options || {};
  const configFile = opts.configFile || path.join(__dirname, 'config.json');
  const fetchImpl = opts.fetchImpl || fetch;
  const state = { results: new Map(), remote: null, searching: false };

  function loadConfig() {
    let saved = {};
    try {
      saved = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    } catch (e) {
      saved = {};
    }
    return {
      dataDir: saved.dataDir || process.env.FINDER_DATA || path.join(os.homedir(), 'Downloads', 'IndiaMart 4 Cr'),
      dashboardLink: saved.dashboardLink || ''
    };
  }

  function saveConfig(changes) {
    const next = Object.assign(loadConfig(), changes);
    fs.writeFileSync(configFile, JSON.stringify(next, null, 2));
    return next;
  }

  async function syncCampaign(link) {
    const data = await finder.callCampaign(link, { action: 'contacts' }, fetchImpl);
    state.remote = { emails: data.emails, phones: data.phones, domains: data.suppressedDomains || [], leads: data.leads, at: new Date().toISOString() };
    return state.remote;
  }

  const routes = {
    'GET /api/meta': () => {
      const cfg = loadConfig();
      return {
        dataDir: cfg.dataDir,
        dataFound: fs.existsSync(path.join(cfg.dataDir, 'By_Industry')),
        industries: finder.listIndustries(cfg.dataDir).map(i => ({ key: i.key, name: i.name, count: i.count })),
        campaignLinked: !!cfg.dashboardLink,
        campaign: state.remote ? { leads: state.remote.leads, emails: state.remote.emails.length, at: state.remote.at } : null
      };
    },

    'POST /api/search': async body => {
      if (state.searching) throw httpError(409, 'A search is already running. Wait for it to finish.');
      const cfg = loadConfig();
      if (!fs.existsSync(path.join(cfg.dataDir, 'By_Industry'))) throw httpError(400, 'No IndiaMart data at ' + cfg.dataDir + ' (expected a By_Industry folder).');
      state.searching = true;
      try {
        if (body.excludeCampaign !== false && cfg.dashboardLink && !state.remote) {
          try { await syncCampaign(cfg.dashboardLink); } catch (e) { /* fall back to the local campaign data */ }
        }
        const exclude = body.excludeCampaign === false ? null : finder.campaignExclusions(ROOT, state.remote);
        const res = await finder.search({ dataDir: cfg.dataDir, industries: body.industries, filters: body.filters, limit: body.limit, exclude: exclude });
        state.results = new Map(res.results.map(l => [l.key, l]));
        return { results: res.results, stats: res.stats };
      } finally {
        state.searching = false;
      }
    },

    'POST /api/preview': body => {
      const lead = state.results.get(String(body.key));
      if (!lead) throw httpError(404, 'That lead isn\'t in the current results. Search again.');
      const t = finder.toCampaignRow(lead);
      return { subject: t.copy.subject, e1: t.copy.e1, bump: t.copy.bump, dm: t.copy.dm, problems: t.problems, dossier: t.row['Lead Research Dossier'] };
    },

    'POST /api/export': body => {
      const keys = Array.isArray(body.keys) && body.keys.length ? body.keys : Array.from(state.results.keys());
      const leads = keys.map(k => state.results.get(String(k))).filter(Boolean);
      return { csv: finder.toCsv(leads, finder.EXPORT_COLUMNS), count: leads.length };
    },

    'POST /api/link': async body => {
      finder.parseDashboardLink(body.dashboardLink); // readable error for a wrong link
      const remote = await syncCampaign(body.dashboardLink);
      saveConfig({ dashboardLink: String(body.dashboardLink).trim() });
      return { leads: remote.leads, emails: remote.emails.length };
    },

    'POST /api/data-dir': body => {
      const dir = String(body.dataDir || '').trim();
      if (!fs.existsSync(path.join(dir, 'By_Industry'))) throw httpError(400, 'No By_Industry folder inside ' + dir);
      saveConfig({ dataDir: dir });
      return { dataDir: dir, industries: finder.listIndustries(dir).length };
    },

    'POST /api/push': async body => {
      const cfg = loadConfig();
      if (!cfg.dashboardLink) throw httpError(400, 'Connect the campaign first: paste your private dashboard link.');
      const keys = Array.isArray(body.keys) ? body.keys.map(String) : [];
      if (!keys.length) throw httpError(400, 'Tick the leads to add first.');
      if (keys.length > 5000) throw httpError(400, 'At most 5,000 leads at a time.');
      const rows = [];
      let copyProblems = 0;
      keys.forEach(k => {
        const lead = state.results.get(k);
        if (!lead || !lead.email) return;
        const t = finder.toCampaignRow(lead);
        if (t.problems.length) { copyProblems++; return; }
        rows.push(t.row);
      });
      if (!rows.length) throw httpError(400, 'None of the ticked leads can be added (they need an email address).');
      const res = await finder.pushToCampaign(cfg.dashboardLink, rows, fetchImpl);
      rows.forEach(r => { const l = state.results.get(r['Lead ID']); if (l) l.inCampaign = true; });
      try { await syncCampaign(cfg.dashboardLink); } catch (e) { /* next search syncs again */ }
      return Object.assign(res, { copyProblems: copyProblems, sent: rows.length });
    }
  };

  async function handle(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
      }
      if (url.pathname === '/favicon.ico') {
        res.writeHead(204);
        return res.end();
      }
      const route = routes[req.method + ' ' + url.pathname];
      if (!route) throw httpError(404, 'Not found');
      const body = req.method === 'POST' ? await readJson(req) : {};
      const data = await route(body);
      send(res, 200, { ok: true, data: data });
    } catch (err) {
      send(res, err.status || 500, { ok: false, error: err.message });
    }
  }

  return { handle: handle, state: state, loadConfig: loadConfig };
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function send(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(httpError(413, 'Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch (e) {
        reject(httpError(400, 'Body must be JSON'));
      }
    });
    req.on('error', reject);
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 4500;
  const app = createApp();
  http.createServer(app.handle).listen(port, '127.0.0.1', () => {
    const cfg = app.loadConfig();
    console.log('Lead Finder running at http://localhost:' + port);
    console.log('IndiaMart data: ' + cfg.dataDir + (fs.existsSync(path.join(cfg.dataDir, 'By_Industry')) ? '' : '  (NOT FOUND: set it in the app)'));
    console.log('Campaign: ' + (cfg.dashboardLink ? 'connected' : 'not connected yet (paste your private dashboard link in the app)'));
  });
}

module.exports = { createApp };
