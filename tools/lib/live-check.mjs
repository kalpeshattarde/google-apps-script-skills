// Checks a deployed web app from the outside, the way a browser, an external site or a webhook
// provider meets it (used by tools/live-check.mjs; tested against the local emulator).
//   - GET  ?health=1  the kit's health route (WebApp.gs): follows Google's redirect, expects JSON ok
//   - GET  /exec      the home page: 200 HTML, a redirect to Google sign-in (access not "anyone"), or one of
//                     Google's error pages, named with what it means ("does not exist" / "unable to open the file")
//   - GET  ?page=Name optional page check
//   - POST            only when asked: runs doPost for real (it may write to _Inbox) and follows the
//                     one-time redirect with a GET, as a correct client does
// It sends nothing else, never prints the value of a "key" parameter, and gives up after a timeout.

const SIGN_IN_HOSTS = /(^|\.)accounts\.google\.com$/;
const mask = (u) => u.replace(/([?&]key=)[^&]*/gi, '$1•••');

// Google's Drive error pages, served before doGet runs (kit observation 2026-10-25, research/sources.md):
// an unknown deployment id → "does not exist"; a deployment Google will not serve to this visitor →
// "unable to open the file at this time" (US English) / "at present" (other English locales).
const GOOGLE_PAGES = [
  { re: /the file you have requested does not exist/i, status: 'fail', label: 'Google\'s "file does not exist" page' },
  { re: /unable to open the file/i, status: 'access', label: 'Google\'s "Sorry, unable to open the file" page' }
];
const PAGE_HELP = {
  'does not exist': 'No deployment with this id: a typo, a deleted or replaced deployment (copy the URL again from Deploy → Manage deployments), or a reserved parameter (c, sid).',
  'unable to open': 'The deployment exists, but Google did not serve it to this signed-out check: "Who has access" is not "Anyone", or the deployment is archived. People signed in to several Google accounts get the same page in their browser. Fixes: skill gas-web-app-access.'
};
const googlePage = (html) => GOOGLE_PAGES.find(p => p.re.test(html || '')) || null;

/** Follows up to 5 redirects with GET (as browsers and correct clients do after 302). */
async function follow(url, init, { fetchImpl = fetch, timeoutMs = 30000 } = {}) {
  const hops = [];
  let current = url, opts = init, res;
  const t0 = Date.now();
  for (let i = 0; i <= 5; i++) {
    res = await fetchImpl(current, { ...opts, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
    hops.push({ status: res.status, url: mask(current) });
    if (res.status < 300 || res.status >= 400 || !res.headers.get('location')) break;
    const next = new URL(res.headers.get('location'), current);
    if (SIGN_IN_HOSTS.test(next.hostname) || next.pathname === '/__gas/signin') {
      hops.push({ status: 'sign-in', url: next.origin + next.pathname });
      return { res: null, hops, ms: Date.now() - t0, signIn: true };
    }
    current = next.href;
    opts = { headers: (init && init.headers) || {} }; // the redirect target is fetched with GET
  }
  return { res, hops, ms: Date.now() - t0, signIn: false };
}

/**
 * @param {{url:string, page?:string, post?:string, query?:string, contentType?:string, expectPublic?:boolean,
 *          allowHttp?:boolean, timeoutMs?:number, fetchImpl?:Function, headers?:Object}} o
 * @return {Promise<{url:string, checks:Array<{name:string, status:'pass'|'fail'|'info', detail:string, ms?:number}>, ok:boolean}>}
 */
export async function checkDeployment(o) {
  const checks = [];
  const add = (name, status, detail, ms) => checks.push({ name, status, detail, ms });
  let base;
  try { base = new URL(o.url); } catch { throw new Error('--url must be the web app URL (…/macros/s/<id>/exec)'); }
  if (base.protocol !== 'https:' && !o.allowHttp) throw new Error('Only https URLs (use --allow-http for the local emulator).');
  // Workspace deployments carry the domain: /a/macros/<domain>/s/<id>/exec.
  if (/\/macros\/u\/\d+\/s\//.test(base.pathname)) add('URL', 'fail', 'The link holds a Google account index (/u/N/): remove it — such links failed for people with several accounts. Share …/macros/s/<id>/exec.');
  else if (!/^(\/a\/macros\/[^/]+|\/macros)\/s\/[\w-]+\/(exec|dev)$/.test(base.pathname)) add('URL', 'fail', 'Expected …/macros/s/<deployment id>/exec, got ' + base.pathname);
  else if (base.pathname.endsWith('/dev')) add('URL', 'info', '/dev only works for editors signed in to Google in a browser (others get "Sorry, unable to open the file"); share and check the /exec URL.');
  else add('URL', 'pass', 'web app /exec URL');
  base.search = ''; base.hash = '';
  const opts = { fetchImpl: o.fetchImpl, timeoutMs: o.timeoutMs || 30000 };
  const headers = o.headers || {};
  const signInStatus = o.expectPublic ? 'fail' : 'info';
  const signInText = 'Redirects to Google sign-in: "Who has access" is not "Anyone, even anonymous". Fine for staff apps; webhook providers and other websites cannot reach it.';
  const seen = new Set(); // Google error pages met, explained once at the end
  /** A non-OK reply: names Google's error page when it is one. */
  const failed = (name, res, type, html, ms) => {
    const page = googlePage(html);
    if (!page) return add(name, 'fail', 'HTTP ' + res.status + (type ? ' ' + type : ''), ms);
    seen.add(page.status === 'fail' ? 'does not exist' : 'unable to open');
    add(name, page.status === 'fail' ? 'fail' : signInStatus, 'HTTP ' + res.status + ' — ' + page.label, ms);
  };

  try {
    const h = await follow(base.href + '?health=1', { headers }, opts);
    if (h.signIn) add('Health (?health=1)', signInStatus, signInText, h.ms);
    else {
      const text = await h.res.text();
      let body = null; try { body = JSON.parse(text); } catch { /* not JSON */ }
      const via = h.hops.length > 1 ? ' via ' + h.hops.slice(1).map(x => new URL(x.url).host).join(' → ') : '';
      if (h.res.status === 200 && body && body.ok === true) add('Health (?health=1)', 'pass', 'HTTP 200, JSON ok' + via + (h.hops.length > 1 ? ' (ContentService redirect, as documented)' : ''), h.ms);
      else if (h.res.status === 200) add('Health (?health=1)', 'info', 'HTTP 200 but no JSON health reply — the project may not have the kit\'s WebApp.gs health route', h.ms);
      else failed('Health (?health=1)', h.res, '', text, h.ms);
    }
  } catch (e) { add('Health (?health=1)', 'fail', e.name === 'TimeoutError' ? 'No reply within the timeout' : e.message); }

  for (const [name, query] of [['Home page', ''], ...(o.page ? [['Page ' + o.page, '?page=' + encodeURIComponent(o.page)]] : [])]) {
    try {
      const r = await follow(base.href + query, { headers }, opts);
      if (r.signIn) { add(name, signInStatus, signInText, r.ms); continue; }
      const type = r.res.headers.get('content-type') || '';
      const html = await r.res.text();
      const title = (/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1];
      if (r.res.status === 200 && /text\/html/.test(type)) add(name, /You do not have access|This page is not installed/.test(html) ? 'fail' : 'pass', 'HTTP 200 HTML' + (title ? ' — title "' + title.trim() + '"' : ''), r.ms);
      else failed(name, r.res, type, html, r.ms);
    } catch (e) { add(name, 'fail', e.name === 'TimeoutError' ? 'No reply within the timeout' : e.message); }
  }
  for (const key of seen) add('What it means', 'info', PAGE_HELP[key]);

  if (o.post !== undefined) {
    const target = base.href + (o.query ? '?' + o.query.replace(/^\?/, '') : '');
    try {
      const r = await follow(target, { method: 'POST', body: o.post, headers: { 'Content-Type': o.contentType || 'application/json', ...headers } }, opts);
      if (r.signIn) add('POST (doPost)', 'fail', signInText, r.ms);
      else {
        const text = (await r.res.text()).slice(0, 300);
        const redirected = r.hops.length > 1;
        add('POST (doPost)', r.res.status === 200 ? 'pass' : 'fail', 'HTTP ' + r.res.status + (redirected ? ' after the one-time redirect' : '') + ': ' + text.replace(/\s+/g, ' '), r.ms);
        if (!redirected) add('POST redirect', 'info', 'No redirect: doPost returned HTML (or an error page), not ContentService output.');
      }
    } catch (e) { add('POST (doPost)', 'fail', e.name === 'TimeoutError' ? 'No reply within the timeout' : e.message); }
  }
  return { url: mask(o.url), checks, ok: !checks.some(c => c.status === 'fail') };
}
