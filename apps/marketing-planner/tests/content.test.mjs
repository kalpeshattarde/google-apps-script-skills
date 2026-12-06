// Content-pipeline + leads-by-source tests for AKcelerateHQ Marketing Planner (prototype) on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

test('content moves through the status pipeline and lists by status', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const id = run("api('records.create', { table: 'ContentItems', record: { title: 'Launch post', channel: 'Instagram' } }).data.id");
  run("api('records.create', { table: 'ContentItems', record: { title: 'Newsletter', channel: 'Email' } })");

  const set = run("api('content.setStatus', { id: '" + id + "', status: 'Published' })");
  assert.equal(set.ok, true, JSON.stringify(set.error || ''));
  assert.equal(set.data.status, 'Published');

  const published = run("api('content.list', { query: { filters: { status: 'Published' } } })");
  assert.equal(published.ok, true);
  assert.equal(published.data.rows.length, 1);
  assert.equal(published.data.rows[0].title, 'Launch post');
});

test('an unknown status is rejected', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const id = run("api('records.create', { table: 'ContentItems', record: { title: 'X' } }).data.id");
  const res = run("api('content.setStatus', { id: '" + id + "', status: 'Posted' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});

test('leads.bySource tallies Customers by source', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("api('records.create', { table: 'Customers', record: { name: 'A', source: 'Instagram' } })");
  run("api('records.create', { table: 'Customers', record: { name: 'B', source: 'Instagram' } })");
  run("api('records.create', { table: 'Customers', record: { name: 'C', source: 'Referral' } })");
  run("api('records.create', { table: 'Customers', record: { name: 'D' } })"); // no source → Unknown
  const res = run("api('leads.bySource', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.Instagram, 2);
  assert.equal(res.data.Referral, 1);
  assert.equal(res.data.Unknown, 1);
});

test('campaigns.create raises new campaign with budget and status', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run(`api('campaigns.create', {
    name: 'Diwali Festive Ads',
    channel: 'Instagram',
    budget: 50000,
    spent: 12000,
    status: 'Active',
    targetAudience: 'SMB owners'
  })`);
  assert.equal(res.ok, true, JSON.stringify(res.error || ''));
  assert.equal(res.data.name, 'Diwali Festive Ads');
  assert.equal(res.data.channel, 'Instagram');
  assert.equal(res.data.budget, 50000);
});

test('campaigns.list and campaigns.kpis compute lead attribution and cost per lead', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  // Create 2 customers from Instagram
  run("api('records.create', { table: 'Customers', record: { name: 'Lead 1', source: 'Instagram' } })");
  run("api('records.create', { table: 'Customers', record: { name: 'Lead 2', source: 'Instagram' } })");

  run(`api('campaigns.create', {
    name: 'Instagram Growth',
    channel: 'Instagram',
    budget: 20000,
    spent: 4000,
    status: 'Active'
  })`);

  const listRes = run("api('campaigns.list')");
  assert.equal(listRes.ok, true);
  assert.equal(listRes.data.length, 1);
  assert.equal(listRes.data[0].leadCount, 2);
  assert.equal(listRes.data[0].costPerLead, 2000); // 4000 / 2
  assert.equal(listRes.data[0].budgetBurnPct, 20); // 4000 / 20000 * 100

  const kpis = run("api('campaigns.kpis')");
  assert.equal(kpis.ok, true);
  assert.equal(kpis.data.campaignCount, 1);
  assert.equal(kpis.data.activeCampaigns, 1);
  assert.equal(kpis.data.totalBudget, 20000);
  assert.equal(kpis.data.totalSpent, 4000);
  assert.equal(kpis.data.totalLeads, 2);
  assert.equal(kpis.data.costPerLead, 2000);
});

test('content.calendar groups items by channel and publication month', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("api('records.create', { table: 'ContentItems', record: { title: 'Post 1', channel: 'LinkedIn', publishDate: '2026-11-01' } })");
  run("api('records.create', { table: 'ContentItems', record: { title: 'Post 2', channel: 'LinkedIn', publishDate: '2026-11-15' } })");
  run("api('records.create', { table: 'ContentItems', record: { title: 'Post 3', channel: 'Instagram', publishDate: '2026-12-01' } })");

  const cal = run("api('content.calendar', {})");
  assert.equal(cal.ok, true);
  assert.equal(cal.data.totalItems, 3);
  assert.equal(cal.data.byChannel.LinkedIn, 2);
  assert.equal(cal.data.byChannel.Instagram, 1);
  const nov = cal.data.months.find(m => m.month === '2026-11');
  assert.ok(nov);
  assert.equal(nov.count, 2);
});

test('campaigns.byChannel summarizes performance across marketing channels', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("api('records.create', { table: 'Customers', record: { name: 'Customer 1', source: 'LinkedIn Post' } })");

  run(`api('campaigns.create', {
    name: 'B2B Enterprise',
    channel: 'LinkedIn',
    budget: 30000,
    spent: 10000,
    status: 'Active'
  })`);

  const rep = run("api('campaigns.byChannel', {})");
  assert.equal(rep.ok, true);
  const li = rep.data.find(c => c.channel === 'LinkedIn');
  assert.ok(li);
  assert.equal(li.campaignCount, 1);
  assert.equal(li.budget, 30000);
  assert.equal(li.spent, 10000);
  assert.equal(li.leads, 1);
  assert.equal(li.cpl, 10000);
});

test('seedSampleData populates rich realistic marketing and campaign data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.campaigns, 3);
  assert.equal(res.data.seeded.contentItems, 5);
  assert.equal(res.data.seeded.customers, 10);

  const camps = run("Db.query('Campaigns', {}).rows");
  assert.equal(camps.length, 3);

  const kpis = run("api('campaigns.kpis', {})");
  assert.equal(kpis.ok, true);
  assert.equal(kpis.data.campaignCount, 3);
  assert.ok(kpis.data.totalBudget > 0);
  assert.ok(kpis.data.totalSpent > 0);
});

test('content.whatsapp generates creator briefs, review requests, and campaign briefs with WhatsApp URLs', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');

  const itemId = run(`api('records.create', {
    table: 'ContentItems',
    record: {
      title: 'Top 5 Productivity Tips for Founders',
      channel: 'LinkedIn',
      status: 'Idea',
      publishDate: '2026-12-05',
      sourceTag: 'linkedin-growth'
    }
  }).data.id`);

  // 1. Deliverable brief for content creator
  const briefRes = run(`api('content.whatsapp', {
    id: '${itemId}',
    type: 'brief',
    recipientName: 'Rahul Verma',
    phone: '9876543210',
    brief: 'Create a 5-carousel slide deck highlighting time-saving automation hacks',
    targetFormat: 'PDF Carousel (1080x1350)'
  })`);
  assert.equal(briefRes.ok, true, JSON.stringify(briefRes.error || ''));
  assert.equal(briefRes.data.type, 'brief');
  assert.equal(briefRes.data.phone, '919876543210');
  assert.ok(briefRes.data.text.includes('Top 5 Productivity Tips for Founders'));
  assert.ok(briefRes.data.text.includes('Rahul Verma'));
  assert.ok(briefRes.data.text.includes('PDF Carousel'));
  assert.ok(briefRes.data.url.includes('https://wa.me/919876543210?text='));

  // 2. Review request for draft / approval
  run(`api('content.setStatus', { id: '${itemId}', status: 'Draft' })`);
  const reviewRes = run(`api('content.whatsapp', {
    id: '${itemId}',
    type: 'review',
    recipientName: 'Ananya Sharma',
    phone: '+91 98200 12345',
    assetUrl: 'https://drive.google.com/file/d/sample123',
    notes: 'Please review slide 3 copy before we schedule'
  })`);
  assert.equal(reviewRes.ok, true);
  assert.equal(reviewRes.data.type, 'review');
  assert.equal(reviewRes.data.phone, '919820012345');
  assert.ok(reviewRes.data.text.includes('Content Review Request'));
  assert.ok(reviewRes.data.text.includes('https://drive.google.com/file/d/sample123'));
  assert.ok(reviewRes.data.text.includes('Please review slide 3 copy'));

  // 3. Campaign briefing
  const campId = run(`api('campaigns.create', {
    name: 'Year-End Enterprise SaaS Blitz',
    channel: 'Google Ads',
    budget: 150000,
    spent: 45000,
    status: 'Active',
    targetAudience: 'CTOs and IT Heads in Tier-1 cities',
    startDate: '2026-12-01',
    endDate: '2026-12-31'
  }).data.id`);

  const campRes = run(`api('content.whatsapp', {
    id: '${campId}',
    type: 'campaign',
    phone: '9988776655'
  })`);
  assert.equal(campRes.ok, true);
  assert.equal(campRes.data.type, 'campaign');
  assert.equal(campRes.data.phone, '919988776655');
  assert.ok(campRes.data.text.includes('Year-End Enterprise SaaS Blitz'));
  assert.ok(campRes.data.text.includes('₹1,50,000'));
  assert.ok(campRes.data.text.includes('Tier-1 cities'));

  // Validation
  const errRes = run(`api('content.whatsapp', {})`);
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error.code, 'VALIDATION');
});
