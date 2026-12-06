// Gumroad product list checks (deployment/gumroad/products.json and its listings). The list is the repository's
// record of what is for sale; Gumroad itself holds the products. Plan: docs/gumroad/GUMROAD_PLAN.md; standing task:
// docs/CONTINUATION.md ("Gumroad setup — every product"). No file, no check: a checkout without it passes.
import fs from 'node:fs';
import path from 'node:path';
import { isPlainObject, readJson } from './core.mjs';
import { CREDENTIAL_RULES, ENV_ID_RULES, scanText } from './rules.mjs';

export const GUMROAD = { dir: 'deployment/gumroad', products: 'deployment/gumroad/products.json', listings: 'deployment/gumroad/listings' };
// 'gumroad draft': an unpublished draft product exists on Gumroad (docs/gumroad/UPLOAD_PLAN.md); 'listed': on sale.
export const PRODUCT_STATUS = ['not started', 'checked', 'listing drafted', 'gumroad draft', 'listed'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
// Built from char codes: an en or em dash, banned in outward copy (house rule; the brain's voice-and-copy-rules.md).
const DASH_RE = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
// What must never be in this public repository: a product's own link, a licence key (Gumroad's are 4 groups of 8).
const GUMROAD_RULES = [
  { id: 'gumroad-link', re: /\b(?:[a-z0-9-]+\.)?gumroad\.com\/(?:l|checkout)\/[A-Za-z0-9_-]+|\bgum\.co\/[A-Za-z0-9_-]+/g, what: 'a Gumroad product link' },
  { id: 'licence-key', re: /\b[0-9A-F]{8}-[0-9A-F]{8}-[0-9A-F]{8}-[0-9A-F]{8}\b/g, what: 'a licence key' },
];

/** The number of automations an app declares in APP_AUTOMATIONS (its src/*.gs), or null when it declares none. */
export function automationCount(root, app) {
  const src = path.join(root, app.path, app.srcDir || 'src');
  let text = '';
  try {
    for (const f of fs.readdirSync(src)) if (f.endsWith('.gs')) text += fs.readFileSync(path.join(src, f), 'utf8') + '\n';
  } catch {
    return null;
  }
  const m = /^const APP_AUTOMATIONS = \[([\s\S]*?)^\];/m.exec(text);
  return m ? (m[1].match(/^\s+id: '/gm) || []).length : null;
}

function listingFiles(root) {
  try {
    return fs.readdirSync(path.join(root, GUMROAD.listings)).filter((f) => !f.startsWith('.'));
  } catch {
    return [];
  }
}

export function checkGumroad(ctx, r, check = 'gumroad') {
  const { root } = ctx;
  const j = readJson(root, GUMROAD.products);
  if (j.missing) return;
  if (j.error) return r.error(check, GUMROAD.products, 'not valid JSON: ' + j.error);
  const doc = j.value;
  const file = GUMROAD.products;
  if (!isPlainObject(doc)) return r.error(check, file, 'must be a JSON object');
  if (doc.schemaVersion !== 1) r.error(check, file, 'schemaVersion must be 1');
  if (!isPlainObject(doc.products)) return r.error(check, file, '"products" must be an object keyed by app id');
  const apps = (ctx.manifest && ctx.manifest.apps) || {};

  for (const [id, p] of Object.entries(doc.products)) {
    const at = `${file} products.${id}`;
    if (!isPlainObject(p)) {
      r.error(check, at, 'must be an object');
      continue;
    }
    const app = apps[id];
    if (!app) {
      r.error(check, at, 'is not an app in deployment/manifests/apps.json');
      continue;
    }
    if (app.status !== 'active') r.error(check, at, `the app is ${app.status}: only active apps are for sale`);
    if (p.version !== app.version) r.error(check, at, `version ${p.version} differs from the manifest's ${app.version}: update it (and the listing) with the release`);
    const n = automationCount(root, app);
    if ((p.automations ?? null) !== n) r.error(check, at, `automations ${p.automations ?? null} differs from the app's APP_AUTOMATIONS (${n})`);
    if (!PRODUCT_STATUS.includes(p.status)) r.error(check, at, `status must be one of: ${PRODUCT_STATUS.join(', ')}`);
    // A Gumroad category path as list_categories gives it (e.g. business-and-money/accounting): it decides Discover.
    if (p.category !== undefined && !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(String(p.category))) r.error(check, at, 'category must be a Gumroad category path, e.g. business-and-money/accounting');
    // "checked" is { date, version }: the day a version passed the check on a real copy (plan section 3). A product is
    // listed only after it; a listing may be drafted before, but not put on sale. Only a checked version goes to buyers
    // (publish-template.mjs push --edition refuses any other), so a release after the check waits for its own check.
    const c = p.checked;
    if (c !== undefined && c !== null) {
      if (!isPlainObject(c) || !DATE_RE.test(String(c.date)) || !SEMVER_RE.test(String(c.version))) {
        r.error(check, at, 'checked must be null or { "date": "YYYY-MM-DD", "version": "x.y.z" }');
      } else if (c.version !== p.version) {
        r.warn(check, at, `v${p.version} has not been checked on a real copy (checked covers v${c.version}); buyers keep v${c.version} until it is`);
      }
    }
    if (['checked', 'listed'].includes(p.status) && !c) r.error(check, at, `status "${p.status}" needs "checked": { date, version } of the real-copy check`);
    if (['listing drafted', 'gumroad draft', 'listed'].includes(p.status)) {
      const want = `${GUMROAD.listings}/${id}.md`;
      if (p.listing !== want) r.error(check, at, `listing must be "${want}"`);
      else if (!fs.existsSync(path.join(root, want))) r.error(check, at, `${want} is missing`);
    }
    if (p.price !== undefined) {
      if (!isPlainObject(p.price)) r.error(check, at, 'price must be an object of amounts');
      else for (const [k, v] of Object.entries(p.price)) if (!(typeof v === 'number' && v > 0)) r.error(check, at, `price.${k} must be a positive number`);
    }
  }

  for (const f of listingFiles(root)) {
    const rel = `${GUMROAD.listings}/${f}`;
    const id = f.replace(/\.md$/, '');
    if (!f.endsWith('.md') || !doc.products[id]) r.error(check, rel, 'is not the listing of a product in products.json');
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    const lines = text.split('\n');
    const dash = lines.findIndex((l) => DASH_RE.test(l));
    if (dash !== -1) r.error(check, `${rel}:${dash + 1}`, 'an en or em dash: outward copy uses a full stop, comma or colon');
  }

  // A copy link, a product link or a key here would give the paid edition away: errors, not the secrets check's warnings.
  const scan = [GUMROAD.products, ...listingFiles(root).map((f) => `${GUMROAD.listings}/${f}`)];
  for (const rel of scan) {
    let text;
    try {
      text = fs.readFileSync(path.join(root, rel), 'utf8');
    } catch {
      continue;
    }
    for (const f of scanText(text, [...GUMROAD_RULES, ...ENV_ID_RULES, ...CREDENTIAL_RULES])) {
      r.error(check, `${rel}:${f.line}`, `holds ${f.what} (${f.preview}): the repository is public; it lives on Gumroad only [${f.rule}]`);
    }
  }
}
