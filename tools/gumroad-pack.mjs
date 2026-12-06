#!/usr/bin/env node
// The Gumroad upload pack of each product: every field its Gumroad product takes, built from the checked listing
// (deployment/gumroad/listings/<id>.md), deployment/gumroad/products.json and catalog.edition, and checked against
// Gumroad's limits. One source for both ways of uploading (docs/gumroad/UPLOAD_PLAN.md): the Gumroad connector
// (create_draft_product, update_product, add_cover, add_file, add_content_link) or the product editor by hand or
// with Claude in Chrome (PASTE-SHEET.md). It also says what is still missing before the product can go on sale.
//
//   node tools/gumroad-pack.mjs [<app-id> ...] [--out <folder outside this repository>] [--check]
//
// Default ids: every product with a listing. Default out: ../AKcelerateHQ-Template-Apps/Gumroad (next to the setup
// guides). Writes <out>/<id>/gumroad-pack.json and PASTE-SHEET.md. --check writes nothing: it prints the readiness
// table and exits 1 when a pack breaks a limit. Read-only towards Gumroad: this tool never calls it. The pack holds no
// copy link and no Gumroad ID: the Business Edition link goes from `publish-template.mjs links --edition` straight into
// Gumroad, never through a file in this repository.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
// Gumroad's limits, as its connector states them (update_product): tags up to ten, 2 to 20 characters each;
// the receipt message up to 500 characters, its button up to 26; the permalink letters, numbers, dashes, underscores.
export const LIMITS = { tags: 10, tagMin: 2, tagMax: 20, receipt: 500, button: 26, summary: 200 };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');

/** The listing split into what Gumroad takes: name, lead paragraph, the body as Markdown lines, tags. */
export function parseListing(text) {
  const parts = text.split(/^---\s*$/m);
  if (parts.length < 2) throw new Error('listing has no "---" line between the owner\'s notes and the listing');
  const body = parts.slice(1).join('---').split(/\r?\n/);
  const out = { name: '', summary: '', lead: '', lines: [], tags: [] };
  for (let i = 0; i < body.length; i++) {
    const l = body[i];
    let m;
    if ((m = /^\*\*Name:\*\*\s*(.+)$/.exec(l))) out.name = m[1].trim();
    else if ((m = /^\*\*Summary:\*\*\s*(.+)$/.exec(l))) out.summary = m[1].trim();
    else if (/^\*\*Short description:\*\*\s*$/.test(l)) {
      const lead = [];
      while (i + 1 < body.length && body[i + 1].trim()) lead.push(body[++i].trim());
      out.lead = lead.join(' ');
    } else if ((m = /^\*\*Tags:\*\*\s*(.+)$/.exec(l))) out.tags = m[1].split(',').map((t) => t.trim()).filter(Boolean);
    else out.lines.push(l);
  }
  if (!out.name) throw new Error('listing has no **Name:** line');
  if (!out.lead) throw new Error('listing has no **Short description:**');
  return out;
}

/** The listing body (Markdown subset the listings use) as the HTML Gumroad's description takes. */
export function toHtml(lead, lines) {
  const html = [`<p>${inline(lead)}</p>`];
  let list = null;
  const close = () => { if (list) html.push(`</${list}>`); list = null; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trimEnd();
    let m;
    if (!l.trim()) { close(); continue; }
    if ((m = /^###\s+(.+)$/.exec(l))) { close(); html.push(`<h3>${inline(m[1])}</h3>`); continue; }
    if ((m = /^- (.+)$/.exec(l)) || (m = /^\d+\. (.+)$/.exec(l))) {
      const kind = l.startsWith('- ') ? 'ul' : 'ol';
      if (list !== kind) { close(); html.push(`<${kind}>`); list = kind; }
      html.push(`<li>${inline(m[1])}</li>`);
      continue;
    }
    close();
    // A question in bold, its answer on the next line: one paragraph.
    if (/^\*\*[^*]+\*\*\s*$/.test(l) && lines[i + 1] && lines[i + 1].trim()) {
      html.push(`<p>${inline(l.trim())}<br>${inline(lines[++i].trim())}</p>`);
      continue;
    }
    html.push(`<p>${inline(l.trim())}</p>`);
  }
  close();
  return html.join('\n');
}

const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const json = (root, rel) => JSON.parse(read(root, rel));

/** Where the product's assets are on this PC (outside the repository); null for what is not there. */
export function assets(root, id, version, guidesDir) {
  const guideDir = path.join(guidesDir, id);
  const guide = path.join(guideDir, 'setup-guide.pdf');
  const guideHtml = path.join(guideDir, 'setup-guide.html');
  const tours = path.join(root, '..', 'AKcelerateHQ-Content', '07 Product Tours');
  let thumb = null;
  let video = null;
  try {
    for (const d of fs.readdirSync(tours)) {
      const t = path.join(tours, d, `${id}-tour-thumbnail.jpg`);
      if (fs.existsSync(t)) {
        thumb = t;
        const v = path.join(tours, d, `${id}-tour-16x9.mp4`);
        video = fs.existsSync(v) ? v : null;
      }
    }
  } catch { /* no content folder on this PC */ }
  // A guide counts for this version only (it says "Business Edition v<version>").
  const guideFresh = fs.existsSync(guide) && fs.existsSync(guideHtml) && read('', guideHtml).includes(`Business Edition v${version}.`);
  return { guide: fs.existsSync(guide) ? guide : null, guideFresh, cover: thumb, video };
}

/** One product's pack: the fields, the assets, the problems (limits broken) and what is still missing. */
export function buildPack(root, id, { guidesDir } = {}) {
  const products = json(root, 'deployment/gumroad/products.json').products || {};
  const p = products[id];
  if (!p) throw new Error(`${id} is not a product in deployment/gumroad/products.json`);
  if (!p.listing) throw new Error(`${id} has no listing yet`);
  const manifest = json(root, 'deployment/manifests/apps.json');
  const app = manifest.apps[id];
  const catalog = json(root, 'deployment/templates/catalog.json');
  const support = catalog.support || {};
  const L = parseListing(read(root, p.listing));
  const price = p.price || {};
  const pack = {
    id,
    status: p.status,
    checked: p.checked || null,
    draft: { name: L.name, price_cents: Math.round((price.usdLaunch || 0) * 100), currency: 'usd', description: toHtml(L.lead, L.lines) },
    update: {
      permalink: id,
      category: p.category || 'business-and-money',
      tags: L.tags,
      // The line under the buy button: the trade's problem, then what the buyer gets (owner's choice of 2026-11-19:
      // short names, the problem here). A listing without its own **Summary:** gets the second half only.
      summary: L.summary || 'Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.',
      additional_details: [
        { name: 'Runs in', value: 'Google Sheets (your own Google account)' },
        { name: 'Version', value: p.version },
        ...(p.automations ? [{ name: 'Automations', value: String(p.automations) }] : []),
        { name: 'Updates', value: '12 months' },
        { name: 'Support', value: '14 days by e-mail' },
      ],
      custom_receipt_text: `Thank you. Press the button below to make your own copy, then follow the setup guide (about 10 minutes). Setup questions: ${support.email || ''}, within 14 days.`,
      custom_view_content_button_text: 'Make your copy',
    },
    content_link: { label: 'Make your copy (Business Edition)', url: null }, // url: only ever given to Gumroad itself
    files: [],
    covers: [],
  };
  const gd = guidesDir || path.join(root, '..', 'AKcelerateHQ-Template-Apps', 'Gumroad');
  const a = assets(root, id, p.version, gd);
  if (a.guide) pack.files.push({ local: a.guide, display_name: `${app ? app.name : id} setup guide.pdf` });
  if (a.cover) pack.covers.push({ local: a.cover, what: '1280x720 image (the tour thumbnail)' });
  if (a.video) pack.covers.push({ local: a.video, what: '60-second tour (16:9): upload it to YouTube, then add its link as the first cover' });

  const problems = [];
  const text = [L.name, L.lead, ...L.lines, pack.update.summary, pack.update.custom_receipt_text].join('\n');
  if (DASH.test(text)) problems.push('an en or em dash in the listing text');
  if (/Draft notes/i.test(pack.draft.description)) problems.push('the owner\'s draft notes leaked into the description');
  if (L.tags.length > LIMITS.tags) problems.push(`${L.tags.length} tags: Gumroad takes ${LIMITS.tags}`);
  for (const t of L.tags) if (t.length < LIMITS.tagMin || t.length > LIMITS.tagMax) problems.push(`tag "${t}" is not ${LIMITS.tagMin} to ${LIMITS.tagMax} characters`);
  if (pack.update.custom_receipt_text.length > LIMITS.receipt) problems.push('receipt message over 500 characters');
  if (pack.update.custom_view_content_button_text.length > LIMITS.button) problems.push('receipt button text over 26 characters');
  if (pack.update.summary.length > LIMITS.summary) problems.push('summary too long');
  if (!/^[A-Za-z0-9_-]+$/.test(pack.update.permalink)) problems.push('permalink has characters Gumroad refuses');
  if (!pack.draft.price_cents) problems.push('no price in products.json');

  const missing = [];
  if (!a.guide) missing.push('setup guide PDF: node tools/build-setup-guides.mjs ' + id);
  else if (!a.guideFresh) missing.push(`setup guide is not for v${p.version}: rebuild it`);
  if (!a.cover) missing.push('cover image (the tour thumbnail)');
  if (!a.video) missing.push('tour video');
  if (!p.checked || p.checked.version !== p.version) missing.push(`real-copy check of v${p.version} (then the Business Edition link)`);
  pack.problems = problems;
  pack.missing = missing;
  return pack;
}

/** A sheet to paste from, field by field, for the product editor (by hand or with Claude in Chrome). */
export function pasteSheet(pack) {
  const u = pack.update;
  return [
    `# ${pack.draft.name}`,
    '',
    `Gumroad upload pack for \`${pack.id}\`, built by tools/gumroad-pack.mjs from its listing. Status: ${pack.status}. Paste each field into the product editor; nothing here is a copy link or an ID.`,
    '',
    '| Field | Value |',
    '|---|---|',
    `| Name | ${pack.draft.name} |`,
    `| Price | US$ ${(pack.draft.price_cents / 100).toFixed(2)} (the plan's launch idea: confirm before creating) |`,
    `| URL | /l/${u.permalink} |`,
    `| Category | ${u.category} |`,
    `| Tags | ${u.tags.join(', ')} |`,
    `| Summary | ${u.summary} |`,
    ...u.additional_details.map((d) => `| Detail: ${d.name} | ${d.value} |`),
    `| Receipt message | ${u.custom_receipt_text} |`,
    `| Receipt button | ${u.custom_view_content_button_text} |`,
    `| Content button | ${pack.content_link.label}: the Business Edition copy link (\`publish-template.mjs links --edition\`) |`,
    ...pack.files.map((f) => `| File | ${f.display_name} (from ${f.local}) |`),
    ...pack.covers.map((c) => `| Cover | ${c.what} (${c.local}) |`),
    '',
    '## Description (paste as HTML, or type it with the editor\'s formatting)',
    '',
    '```html',
    pack.draft.description,
    '```',
    '',
    pack.missing.length ? '## Still missing\n\n' + pack.missing.map((m) => `- ${m}`).join('\n') : '## Ready: nothing missing',
    '',
  ].join('\n');
}

export function main(argv, { root = REPO_ROOT, log = console.log } = {}) {
  const args = [...argv];
  const i = args.indexOf('--out');
  const out = path.resolve(i === -1 ? path.join(root, '..', 'AKcelerateHQ-Template-Apps', 'Gumroad') : args.splice(i, 2)[1]);
  const checkOnly = args.includes('--check');
  const ids0 = args.filter((x) => !x.startsWith('--'));
  const rel = path.relative(root, out);
  if (!checkOnly && !rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('--out must be a folder outside this repository');
  const products = json(root, 'deployment/gumroad/products.json').products || {};
  const ids = ids0.length ? ids0 : Object.keys(products).filter((id) => products[id].listing);
  let bad = 0;
  log('| Product | Status | Limits | Still missing |');
  log('|---|---|---|---|');
  for (const id of ids) {
    const pack = buildPack(root, id, { guidesDir: out });
    if (pack.problems.length) bad++;
    log(`| ${id} | ${pack.status} | ${pack.problems.length ? pack.problems.join('; ') : 'ok'} | ${pack.missing.join('; ') || 'nothing'} |`);
    if (!checkOnly) {
      const dir = path.join(out, id);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'gumroad-pack.json'), JSON.stringify(pack, null, 2) + '\n');
      fs.writeFileSync(path.join(dir, 'PASTE-SHEET.md'), pasteSheet(pack));
    }
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error('✖ ' + e.message); process.exitCode = 2; }
}
