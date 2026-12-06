// Tests for tools/gumroad-pack.mjs: each product's Gumroad fields, built from its checked listing, within Gumroad's
// limits, with no copy link, Gumroad ID or owner's note in them. Local only: the tool never calls Gumroad.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPack, main, parseListing, pasteSheet, toHtml, LIMITS, REPO_ROOT } from '../gumroad-pack.mjs';

const LISTING = `# Gumroad listing (draft): Demo

> **Draft notes for the owner (not part of the listing).** Secret-ish notes.

---

**Name:** Demo App for Google Sheets

**Summary:** One place for it all. Your own copy.

**Short description:**
First line of the lead,
second line <here>.

### What it does

- **Bold start** and the rest.
- Second item with \`code\`.

### Setup in 3 steps

1. Make a copy.
2. **⚡ Set up the app**.

### Questions

**Where is my data?**
In your own Drive.

**Tags:** Google Sheets, small business, demo
`;

test('parseListing and toHtml: name, lead, lists, headings, questions; the owner\'s notes stay out', () => {
  const L = parseListing(LISTING);
  assert.equal(L.name, 'Demo App for Google Sheets');
  assert.equal(L.summary, 'One place for it all. Your own copy.');
  assert.equal(L.lead, 'First line of the lead, second line <here>.');
  assert.deepEqual(L.tags, ['Google Sheets', 'small business', 'demo']);
  const html = toHtml(L.lead, L.lines);
  assert.match(html, /^<p>First line of the lead, second line &lt;here&gt;\.<\/p>/);
  assert.match(html, /<h3>What it does<\/h3>\n<ul>\n<li><strong>Bold start<\/strong> and the rest\.<\/li>\n<li>Second item with <code>code<\/code>\.<\/li>\n<\/ul>/);
  assert.match(html, /<ol>\n<li>Make a copy\.<\/li>\n<li><strong>⚡ Set up the app<\/strong>\.<\/li>\n<\/ol>/);
  assert.match(html, /<p><strong>Where is my data\?<\/strong><br>In your own Drive\.<\/p>/);
  assert.doesNotMatch(html, /Draft notes|Secret-ish|Tags:|Name:|Summary:/);
  assert.throws(() => parseListing('no separator'), /no "---" line/);
});

test('every Wave 1 pack is within Gumroad\'s limits, holds no link or ID, and names what is missing', () => {
  const products = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/gumroad/products.json'), 'utf8')).products;
  const ids = Object.keys(products).filter((id) => products[id].listing);
  assert.ok(ids.length >= 5);
  for (const id of ids) {
    const pack = buildPack(REPO_ROOT, id, { guidesDir: fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')) });
    assert.deepEqual(pack.problems, [], `${id}: ${pack.problems.join('; ')}`);
    assert.equal(pack.update.permalink, id);
    assert.ok(pack.update.tags.length <= LIMITS.tags);
    assert.ok(pack.update.custom_view_content_button_text.length <= LIMITS.button);
    assert.equal(pack.content_link.url, null, 'the copy link never passes through the pack');
    const all = JSON.stringify(pack) + pasteSheet(pack);
    assert.doesNotMatch(all, /gumroad\.com\/l\/|docs\.google\.com|Draft notes/);
    assert.equal(pack.draft.currency, 'usd');
    assert.ok(pack.draft.price_cents > 0);
    assert.ok(pack.missing.some((m) => /setup guide PDF/.test(m)), 'an empty guides folder: the guide is missing');
    if (!products[id].checked) assert.ok(pack.missing.some((m) => /real-copy check/.test(m)));
  }
});

test('the packs are written outside the repository only; --check writes nothing', () => {
  assert.throws(() => main(['order-manager', '--out', path.join(REPO_ROOT, 'dist', 'packs')], { log: () => {} }), /outside this repository/);
  const lines = [];
  assert.equal(main(['--check'], { log: (l) => lines.push(l) }), 0);
  assert.match(lines.join('\n'), /\| order-manager \| [a-z ]+ \| ok \|/);
});
