/**
 * Tests for the Lead Finder (lead-finder/): parsing, scoring, filters, campaign rows, and the local server end to end
 * against a fake campaign endpoint. Uses a small synthetic IndiaMart folder (made-up companies), never real data.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const finder = require('../lead-finder/lib/finder');
const { createApp } = require('../lead-finder/server');
const { lintCopy } = require('../lib/copywriter');

const HEADER = ['is_paid', 'glusr_usr_custtype_name', 'glusr_usr_approv', 'glusr_usr_listing_status', 'freeshowroom_alias_im', 'glusr_usr_sellinterest',
  'glusr_usr_company_desc', 'salute', 'first_name', 'last_name', 'designation', 'ceo_salute', 'email1', 'email2', 'company_name', 'country', 'add1', 'add2',
  'city', 'locality', 'landmark', 'state', 'zip', 'website', 'glusr_usr_ph_area', 'glusr_usr_ph_number', 'glusr_usr_ph_mobile', 'glusr_usr_ph_mobile_alt',
  'glusr_usr_mobile_country', 'email_verified', 'mobile_verified', 'paidurl', 'mobile1', 'mobile2', 'pns_no', 'contact_address', 'city_state_zip'];

function row(v) {
  return HEADER.map(h => {
    const s = v[h] === undefined ? '' : String(v[h]);
    return /[",]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',');
}

function makeDataDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'im-fixture-'));
  fs.mkdirSync(path.join(dir, 'By_Industry'));
  const pack = [
    { is_paid: 'PAID', first_name: 'RAMESH', last_name: 'Patel', designation: 'Managing Director', email1: 'ramesh@shreepack.example', company_name: 'SHREE PACK INDUSTRIES PVT. LTD.',
      city: 'Ahmedabad', state: 'Gujarat', website: 'shreepack.example', glusr_usr_ph_mobile: '9876500001', email_verified: 'Verified', mobile_verified: 'Verified',
      glusr_usr_sellinterest: 'Corrugated Boxes, Cartons', glusr_usr_company_desc: '<p>We make "corrugated" boxes</p>' },
    { is_paid: 'FREE', first_name: 'anita', designation: 'Owner', email1: 'anita.boxes@gmail.com', company_name: 'Anita Box House', city: 'Surat', state: 'Gujarat',
      glusr_usr_ph_mobile: '9876500002', email_verified: 'Verified', glusr_usr_sellinterest: 'Paper Bags' },
    { is_paid: 'FREE', email1: '', company_name: 'No Mail Printers', city: 'Pune', state: 'Maharashtra', glusr_usr_ph_mobile: '9876500003' },
    { is_paid: 'FREE', first_name: 'Vikas', email1: 'vikas@alreadyin.example', company_name: 'Already In Co', city: 'Mumbai', state: 'Maharashtra', glusr_usr_ph_mobile: '9876500004' }
  ];
  const it = [
    { is_paid: 'PAID', first_name: 'Sara', designation: 'Founder & CEO', email1: 'sara@codeworks.example', company_name: 'Codeworks LLP', city: 'Bengaluru',
      state: 'Karnataka', website: 'https://codeworks.example', glusr_usr_ph_mobile: '9876500005', email_verified: 'Verified', glusr_usr_sellinterest: 'Software Development' }
  ];
  fs.writeFileSync(path.join(dir, 'By_Industry', '08_Packaging_Paper_Printing.csv'), [HEADER.join(',')].concat(pack.map(row)).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'By_Industry', '05_IT_Software_Digital.csv'), [HEADER.join(',')].concat(it.map(row)).join('\r\n') + '\r\n');
  fs.writeFileSync(path.join(dir, 'dedup_summary.json'), JSON.stringify({ industryBreakdown: {
    '08_Packaging_Paper_Printing': { name: 'Packaging, Paper & Printing', count: 4 }, '05_IT_Software_Digital': { name: 'IT, Software, Digital & Telecommunications', count: 1 } } }));
  return dir;
}

const DATA = makeDataDir();
const NONE = { emails: new Set(), phones: new Set() };

test('CSV lines with quotes and commas split correctly', () => {
  assert.deepStrictEqual(finder.splitCsvLine('a,"b, c","say ""hi""",,d'), ['a', 'b, c', 'say "hi"', '', 'd']);
});

test('leads are cleaned and scored: company names, first names, email quality, paid members', async () => {
  assert.strictEqual(finder.cleanCompany('SHREE PACK INDUSTRIES PVT. LTD.'), 'Shree Pack Industries');
  assert.strictEqual(finder.cleanCompany('Codeworks LLP'), 'Codeworks');
  assert.strictEqual(finder.cleanFirstName('RAMESH'), 'Ramesh');
  assert.strictEqual(finder.cleanFirstName('Mr'), '');

  const { results } = await finder.search({ dataDir: DATA, filters: { email: 'any' }, limit: 50, exclude: NONE });
  assert.strictEqual(results.length, 5);
  const best = results[0];
  assert.strictEqual(best.company, 'Shree Pack Industries');
  assert.strictEqual(best.score, 12, 'paid + verified company email + website + name + director + verified mobile + product');
  assert.ok(best.businessEmail && best.emailVerified && best.paid && best.decisionMaker);
  assert.strictEqual(best.description, 'We make "corrugated" boxes', 'HTML stripped');
  assert.match(best.key, /^IM-[0-9a-f]{12}$/);
  const anita = results.find(l => l.company === 'Anita Box House');
  assert.strictEqual(anita.businessEmail, false, 'gmail is a personal address');
  assert.ok(results.every((l, i) => i === 0 || results[i - 1].score >= l.score), 'best first');
});

test('filters: industry, keywords (comma = any), state, email quality, paid, and leads already in the campaign', async () => {
  const find = async (filters, extra) => (await finder.search(Object.assign({ dataDir: DATA, filters: filters, limit: 50, exclude: NONE }, extra))).results.map(l => l.company).sort();
  assert.deepStrictEqual(await find({ email: 'any' }, { industries: ['05_IT_Software_Digital'] }), ['Codeworks']);
  assert.deepStrictEqual(await find({ email: 'any', keywords: 'corrugated boxes, paper bags' }), ['Anita Box House', 'Shree Pack Industries']);
  assert.deepStrictEqual(await find({ email: 'any', keywords: 'corrugated paper' }), [], 'words in one group must all match');
  assert.deepStrictEqual(await find({ email: 'any', states: 'maharashtra' }), ['Already In Co', 'No Mail Printers']);
  assert.deepStrictEqual(await find({ email: 'has', states: 'maharashtra' }), ['Already In Co']);
  assert.deepStrictEqual(await find({ email: 'businessVerified' }), ['Codeworks', 'Shree Pack Industries']);
  assert.deepStrictEqual(await find({ email: 'any', paidOnly: true, cities: 'bengal' }), ['Codeworks']);
  assert.deepStrictEqual(await find({ email: 'any', minScore: 12 }), ['Shree Pack Industries']);

  const res = await finder.search({ dataDir: DATA, filters: { email: 'any' }, limit: 50, exclude: { emails: new Set(['vikas@alreadyin.example']), phones: new Set(['9876500003']) } });
  assert.strictEqual(res.stats.alreadyInCampaign, 2, 'matched by email and by phone');
  assert.ok(!res.results.some(l => /Already In|No Mail/.test(l.company)));
});

test('a picked lead becomes a Master Leads row with IndiaMart copy that passes the copy rules', async () => {
  const { results } = await finder.search({ dataDir: DATA, filters: { email: 'has' }, limit: 50, exclude: NONE });
  results.forEach(l => {
    const t = finder.toCampaignRow(l);
    assert.deepStrictEqual(t.problems, [], l.company + ': ' + t.problems.join('; '));
    assert.strictEqual(t.row['Record Source'], 'IndiaMart');
    assert.strictEqual(t.row['Lead ID'], l.key);
    assert.match(t.row['Email 1 Body'], /on IndiaMart/);
    assert.match(t.row['Email 1 Body'], /IndiaMart enquir/);
  });
  const shree = finder.toCampaignRow(results.find(l => l.company === 'Shree Pack Industries')).row;
  assert.strictEqual(shree['Send To Email'], 'ramesh@shreepack.example');
  assert.strictEqual(shree['WhatsApp Number'], '919876500001');
  assert.strictEqual(shree['Lead Segment / Niche'], 'Packaging, Paper & Printing');
  assert.match(shree['Email 1 Body'], /^h(i|ey) Ramesh,/);
  assert.match(shree['Lead Research Dossier'], /paid IndiaMart member; email verified; contact: RAMESH Patel, Managing Director/);
});

test('CSV export guards against spreadsheet formulas', () => {
  const csv = finder.toCsv([{ a: '=HYPERLINK("x")', b: 'plain, with comma' }], ['a', 'b']);
  assert.strictEqual(csv, 'a,b\r\n"\'=HYPERLINK(""x"")","plain, with comma"\r\n');
});

test('only the private dashboard link is accepted', () => {
  assert.deepStrictEqual(finder.parseDashboardLink('https://script.google.com/macros/s/ABC/exec?key=k123'), { exec: 'https://script.google.com/macros/s/ABC/exec', key: 'k123' });
  ['https://script.google.com/macros/s/ABC/exec', 'https://evil.example/macros/s/ABC/exec?key=k', 'not a link'].forEach(l =>
    assert.throws(() => finder.parseDashboardLink(l), /private dashboard link|isn't a link/));
});

test('Lead Finder app: connect, search, preview, export, and add to campaign through the private link', async () => {
  // Fake campaign endpoint standing in for the Apps Script doPost.
  const campaign = { key: 'secret-key', emails: ['vikas@alreadyin.example'], phones: [], imported: [] };
  const fakeFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const reply = obj => ({ status: 200, text: async () => JSON.stringify(obj) });
    assert.strictEqual(url, 'https://script.google.com/macros/s/DEPLOY/exec');
    if (body.key !== campaign.key) return reply({ ok: false, error: 'Wrong or missing key.' });
    if (body.action === 'contacts') return reply({ ok: true, data: { leads: campaign.emails.length, emails: campaign.emails, phones: campaign.phones } });
    if (body.action === 'importLeads') {
      body.leads.forEach(l => { campaign.imported.push(l); campaign.emails.push(l['Send To Email']); });
      return reply({ ok: true, data: { added: body.leads.length, skippedDuplicates: 0, invalid: 0, totalLeads: campaign.emails.length } });
    }
    return reply({ ok: false, error: 'Unknown action' });
  };

  const configFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'finder-config-')), 'config.json');
  fs.writeFileSync(configFile, JSON.stringify({ dataDir: DATA }));
  const app = createApp({ configFile: configFile, fetchImpl: fakeFetch });
  const server = http.createServer(app.handle);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (p, body) => {
    const res = await fetch(base + p, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.json();
  };

  try {
    const page = await fetch(base + '/');
    assert.match(await page.text(), /AKcelerateHQ Lead Finder/);

    let meta = (await call('/api/meta')).data;
    assert.strictEqual(meta.dataFound, true);
    assert.deepStrictEqual(meta.industries.map(i => i.name), ['IT, Software, Digital & Telecommunications', 'Packaging, Paper & Printing']);
    assert.strictEqual(meta.campaignLinked, false);

    assert.match((await call('/api/push', { keys: ['x'] })).error, /Connect the campaign first/);
    assert.match((await call('/api/link', { dashboardLink: 'https://script.google.com/macros/s/DEPLOY/exec?key=wrong' })).error, /Wrong or missing key/);
    const linked = await call('/api/link', { dashboardLink: 'https://script.google.com/macros/s/DEPLOY/exec?key=secret-key' });
    assert.strictEqual(linked.ok, true);
    assert.strictEqual(JSON.parse(fs.readFileSync(configFile, 'utf8')).dashboardLink, 'https://script.google.com/macros/s/DEPLOY/exec?key=secret-key', 'link saved locally');

    let found = (await call('/api/search', { filters: { email: 'has' }, limit: 50 })).data;
    assert.strictEqual(found.stats.alreadyInCampaign, 1, 'the live campaign contact is skipped');
    const keys = found.results.map(l => l.key);
    assert.strictEqual(keys.length, 3);

    const prev = (await call('/api/preview', { key: keys[0] })).data;
    assert.match(prev.e1, /on IndiaMart/);
    assert.deepStrictEqual(prev.problems, []);

    const csv = (await call('/api/export', { keys: [keys[0]] })).data;
    assert.strictEqual(csv.count, 1);
    assert.match(csv.csv.split('\r\n')[0], /^key,score,company/);

    const pushed = (await call('/api/push', { keys: keys.slice(0, 2) })).data;
    assert.deepStrictEqual([pushed.added, pushed.sent, pushed.batches], [2, 2, 1]);
    assert.strictEqual(campaign.imported.length, 2);
    assert.ok(campaign.imported.every(l => l['Record Source'] === 'IndiaMart' && /on IndiaMart/.test(l['Email 1 Body'])));

    // Added leads are excluded from the next search.
    meta = (await call('/api/meta')).data;
    assert.strictEqual(meta.campaign.leads, 3);
    found = (await call('/api/search', { filters: { email: 'has' }, limit: 50 })).data;
    assert.strictEqual(found.results.length, 1);
    assert.strictEqual(found.stats.alreadyInCampaign, 3);
  } finally {
    server.close();
  }
});

test('domains on the campaign\'s never-contact list are never offered (subdomains included)', async () => {
  const ex = finder.campaignExclusions(path.join(os.tmpdir(), 'no-repo-here'), { emails: [], phones: [], domains: ['AlreadyIn.Example'] });
  assert.ok(finder.inDomainList('vikas@alreadyin.example', ex.domains));
  assert.ok(finder.inDomainList('a@mail.alreadyin.example', ex.domains), 'subdomain of a listed domain');
  assert.ok(!finder.inDomainList('a@alreadyin.example.org', ex.domains), 'a different domain that only starts the same');
  const res = await finder.search({ dataDir: DATA, filters: { email: 'any' }, limit: 50, exclude: ex });
  assert.strictEqual(res.stats.alreadyInCampaign, 1);
  assert.ok(!res.results.some(l => /Already In/.test(l.company)));
});
