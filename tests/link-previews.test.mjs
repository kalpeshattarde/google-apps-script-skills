// templates/integrations/LinkPreviews.gs: smart-chip previews of the app's record links.
// Checks the documented contract on fakes (tests/lib/gas-mocks.mjs CardService): manifest fragment
// ↔ function, event.docs|sheets|slides.matchedUrl.url, a Card with the record's title as header,
// escaped values, nothing for links the app doesn't preview, and no more access than the person's
// own role. Not checked here (needs a real add-on deployment): whether Docs accepts script.google.com
// patterns, the identity the function runs as, the chip itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const FILE = 'templates/integrations/LinkPreviews.gs';
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'templates/link-previews/manifest-fragment.json'), 'utf8'));
const BASE = 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec';

function env(user = 'owner@example.com', { spreadsheetId = 'app-sheet' } = {}) {
  let who = user;
  const e = loadGs([...BACKEND_FILES, FILE], { activeUser: () => who });
  e.run('setupDatabase()'); // the person running setup becomes an admin
  if (spreadsheetId) e.run(`PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ${JSON.stringify(spreadsheetId)})`);
  else e.run(`PropertiesService.getScriptProperties().deleteProperty('SPREADSHEET_ID')`); // setup pinned the bound file (Config.gs); this case has none
  e.as = (u) => { who = u; e.run('Auth.invalidate()'); };
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')') || 'null');
  e.preview = (url, host = 'docs') => e.json(`linkPreviewRecord(${JSON.stringify({ [host]: { matchedUrl: { url } } })})`);
  return e;
}
const fields = (card) => card.sections.flatMap(s => s.widgets).map(w => [w.topLabel, w.text]);

test('manifest fragment: Docs, Sheets and Slides triggers name the public function, with labelText and patterns', () => {
  const { run } = env();
  assert.ok(MANIFEST.oauthScopes.includes('https://www.googleapis.com/auth/workspace.linkpreview'));
  for (const host of ['docs', 'sheets', 'slides']) {
    const triggers = MANIFEST.addOns[host].linkPreviewTriggers;
    assert.ok(triggers.length, host);
    for (const t of triggers) {
      assert.equal(run('typeof ' + t.runFunction), 'function', t.runFunction);
      assert.ok(!t.runFunction.endsWith('_'), 'the manifest names it, so it must be public');
      assert.ok(t.labelText, host + ': labelText is required (even for Slides)');
      assert.ok(t.patterns.every(p => p.hostPattern && !String(p.pathPrefix || '').startsWith('/')), host + ': patterns');
    }
  }
});

test('a record link becomes a card: title from the row, fields in order, empty ones skipped, values escaped', () => {
  const e = env();
  const id = e.run(`Db.create('Customers', { name: 'Asha <b>Rao</b>', status: 'Active', city: 'Pune <i>', email: 'asha@example.com' }).id`);
  const card = e.preview(BASE + '?page=Customers&id=' + id);
  assert.equal(card.kind, 'Card');
  assert.equal(card.header.title, 'Asha bRao/b', 'plain text, no markup characters');
  assert.match(card.header.subtitle, /^Customer · /);
  assert.deepEqual(fields(card), [['Status', 'Active'], ['City', 'Pune &lt;i&gt;'], ['Email', 'asha@example.com']]);
  for (const host of ['sheets', 'slides']) assert.equal(e.preview(BASE + '?id=' + id + '&page=Customers#x', host).header.title, 'Asha bRao/b', host);
});

test('links the app does not preview get nothing back', () => {
  const e = env();
  const id = e.run(`Db.create('Customers', { name: 'Asha' }).id`);
  for (const url of ['', BASE, BASE + '?page=Customers', BASE + '?page=Users&id=' + id, BASE + '?page=toString&id=' + id,
    BASE + '?page=Customers&id=../x', BASE + '?page=Customers&id=%E0%A4%A']) {
    assert.equal(e.preview(url), null, url);
  }
  assert.equal(e.json('linkPreviewRecord({})'), null);
  assert.equal(e.json('linkPreviewRecord()'), null);
});

test('without SPREADSHEET_ID nothing is previewed (in Sheets the active spreadsheet is the user\'s own file)', () => {
  const e = env('owner@example.com', { spreadsheetId: '' });
  const id = e.run(`Db.create('Customers', { name: 'Asha' }).id`);
  assert.equal(e.preview(BASE + '?page=Customers&id=' + id, 'sheets'), null);
});

test('a copied project: the SPREADSHEET_ID it inherited does not switch previews on (the active file may be the user\'s)', () => {
  const e = env();
  const id = e.run(`Db.create('Customers', { name: 'Asha' }).id`);
  assert.ok(e.preview(BASE + '?page=Customers&id=' + id, 'sheets'), 'previews work with the pinned id');
  e.run(`PropertiesService.getScriptProperties().setProperty('APP_SCRIPT_ID', 'the-original-project'); SPREADSHEET_CACHE_ = null;`);
  assert.equal(e.preview(BASE + '?page=Customers&id=' + id, 'sheets'), null);
});

test('the person\'s own role decides: no role → a notice without data; row rules hold for customers', () => {
  const e = env();
  const id = e.run(`Db.create('Customers', { name: 'Asha Rao', city: 'Pune' }).id`);
  const mine = e.run(`Db.create('Payments', { invoiceNo: 'INV-1', customerName: 'Cara', customerEmail: 'cara@example.com', amount: 10, dueDate: '2026-11-01' }).id`);
  const other = e.run(`Db.create('Payments', { invoiceNo: 'INV-2', customerName: 'Dev', customerEmail: 'dev@example.com', amount: 20, dueDate: '2026-11-01' }).id`);
  e.run(`Db.create('Users', { email: 'cara@example.com', name: 'Cara', role: 'customer', active: true }, Auth.context())`);

  e.as('stranger@example.com');
  const notice = e.preview(BASE + '?page=Customers&id=' + id);
  assert.match(notice.header.title, /^Customer in /);
  assert.match(fields(notice)[0][1], /have access/);
  assert.doesNotMatch(JSON.stringify(notice), /Asha|Pune/);

  e.as('cara@example.com');
  assert.equal(e.preview(BASE + '?page=Payments&id=' + mine).header.title, 'INV-1');
  const hidden = e.preview(BASE + '?page=Payments&id=' + other);
  assert.match(fields(hidden)[0][1], /no longer exists, or you can&#39;t see it/, 'same answer as a missing row; escaped like every value');
  assert.doesNotMatch(JSON.stringify(hidden), /INV-2|Dev/);

  e.as('owner@example.com');
  assert.match(fields(e.preview(BASE + '?page=Customers&id=missing-id'))[0][1], /no longer exists/);
});
