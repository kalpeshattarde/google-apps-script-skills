#!/usr/bin/env node
// Builds every generated artifact from the catalog sources.
//
//   node tools/build-catalog.mjs          write outputs
//   node tools/build-catalog.mjs --check  exit 1 if any output is stale or a reference is broken
//
// Inputs:  catalog/src/*.mjs (components, mapping, capabilities, integrations, docs, skills), mockups/shared/{ui.css,ui.js,charts.js},
//          skills/gas-ui-ux-builder/feature-prompt-template.md, skills/*/SKILL.md
// Outputs: catalog/*.json, previews/catalog-data.js, previews/page-preview.js (tools/lib/page-preview.mjs), reference/*.md,
//          templates/frontend/UiKit.html, templates/frontend/pages/* (production pages from mockups, tools/lib/pages.mjs),
//          SKILL-CATEGORIES.md, the generated data block in templates/sharable-app-templates/core/SkillPanel.gs (+ the
//          sharable-app-templates/core/ mirror of SkillPanel.gs and .html) and in mockups/navigation/skills-panel.html
//          (tools/lib/skills-catalog.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pageOutputs } from './lib/pages.mjs';
import { quoteCashOutputs } from './lib/quote-cash-template.mjs';
import { plannerData } from './lib/planner-data.mjs';
import { buildPagePreview } from './lib/page-preview.mjs';
import { buildSkillsCatalog, renderSkillCategoriesMd, renderSkillsReferenceMd, panelDataBlock, mockDataBlock, replaceBlock, skillsJson, PANEL_START, PANEL_END, MOCK_START, MOCK_END } from './lib/skills-catalog.mjs';
import { themeOutputs } from './lib/theme-options.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const exists = p => fs.existsSync(rel(p));
const CHECK = process.argv.includes('--check');

const load = async f => (await import(pathToFileURL(rel('catalog', 'src', f)).href)).default;
const { DOC, VERIFIED } = await import(pathToFileURL(rel('catalog', 'src', 'docs.mjs')).href);
const components = await load('components.mjs');
const mapping = await load('mapping.mjs');
const capabilities = await load('capabilities.mjs');
const integrations = await load('integrations.mjs');
const skillEntries = await load('skills.mjs');
const { SKILL_CATEGORIES } = await import(pathToFileURL(rel('catalog', 'src', 'skills.mjs')).href);

export const CATEGORIES = {
  layout: 'Layout & navigation', tables: 'Tables & records', forms: 'Forms & data entry', dashboards: 'Dashboards & analytics',
  business: 'Business applications', interactions: 'Advanced interactions', design: 'Design system', limits: 'Limits & other architectures',
  automation: 'Automation & jobs', integrations: 'Integrations', security: 'Security & identity', performance: 'Performance & scale'
};
export const IMPLEMENTATIONS = {
  native: 'Native Apps Script / Google Workspace feature',
  custom: 'Custom HTML/CSS/JS in HTML Service (this kit)',
  library: 'Needs an external JavaScript library',
  backend: 'Needs a separate backend or service',
  unsupported: 'Not supported in Apps Script'
};
export const CONTEXTS = { sidebar: 'Sheets/Docs sidebar (~300 px)', dialog: 'Modal dialog in the editor', webapp: 'Apps Script web app', external: 'External frontend calling Apps Script' };

// ------------------------------------------------------------ validation
const errors = [];
const err = m => errors.push(m);
const uniq = (list, name) => { const seen = new Set(); list.forEach(x => { if (seen.has(x.id)) err(`${name}: duplicate id ${x.id}`); seen.add(x.id); }); };
uniq(components, 'components'); uniq(mapping, 'mapping'); uniq(capabilities, 'capabilities'); uniq(integrations, 'integrations');

const mappingIds = new Set(mapping.map(m => m.id));
const checkDocs = (owner, docs) => (docs || []).forEach(d => {
  if (!d || !d.title || !/^https:\/\//.test(d.url || '')) err(`${owner}: invalid doc link ${JSON.stringify(d)}`);
});
const checkRecipes = (owner, recipes) => (recipes || []).forEach(r => { if (!exists(r)) err(`${owner}: recipe not found ${r}`); });

for (const c of components) {
  const own = `component ${c.id}`;
  ['id', 'name', 'category', 'summary', 'problem', 'implementation', 'complexity', 'contexts', 'thumb'].forEach(k => { if (!c[k]) err(`${own}: missing ${k}`); });
  if (!CATEGORIES[c.category]) err(`${own}: unknown category ${c.category}`);
  if (!IMPLEMENTATIONS[c.implementation]) err(`${own}: unknown implementation ${c.implementation}`);
  if (!['basic', 'intermediate', 'advanced'].includes(c.complexity)) err(`${own}: bad complexity`);
  Object.keys(CONTEXTS).forEach(k => { if (!['yes', 'limited', 'no'].includes((c.contexts || {})[k])) err(`${own}: bad context ${k}`); });
  if (c.mockup) { if (!exists(c.mockup)) err(`${own}: mockup not found ${c.mockup}`); }
  else if (!c.limitationNote) err(`${own}: needs a mockup or a limitationNote`);
  (c.mappings || []).forEach(m => { if (!mappingIds.has(m)) err(`${own}: unknown mapping ${m}`); });
  checkRecipes(own, c.recipes); checkDocs(own, c.docs);
}
for (const m of mapping) {
  const own = `mapping ${m.id}`;
  ['requirement', 'frontend', 'preferred', 'alternative', 'whenDifferent', 'performance', 'limitations', 'auth'].forEach(k => { if (m[k] === undefined) err(`${own}: missing ${k}`); });
  if (!CATEGORIES[m.category]) err(`${own}: unknown category ${m.category}`);
  checkRecipes(own, m.recipes); checkDocs(own, m.docs);
}
capabilities.forEach(c => { checkDocs(`capability ${c.id}`, c.docs); if (!c.example) err(`capability ${c.id}: missing example`); });
integrations.forEach(i => checkDocs(`integration ${i.id}`, i.docs));

// ------------------------------------------------------------ enrichment
const templateFiles = new Set();
const kitFiles = {}; // file name → kit path, for the browser's project-structure view
(function walk(dir) {
  for (const f of fs.readdirSync(rel(dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (f.isDirectory()) walk(path.join(dir, f.name));
    else if (!f.name.endsWith('.md')) { templateFiles.add(f.name); if (!kitFiles[f.name]) kitFiles[f.name] = path.join(dir, f.name).split(path.sep).join('/'); }
  }
})('templates');
// UiKit.html and the pages are generated below in this same run; their presence must not depend on a previous build.
templateFiles.add('UiKit.html');
kitFiles['UiKit.html'] = 'templates/frontend/UiKit.html';
let pageFiles;
try {
  pageFiles = pageOutputs(read);
} catch (e) {
  console.error('Page generation failed: ' + e.message);
  process.exit(1);
}
Object.keys(pageFiles).forEach(p => { const n = path.basename(p); templateFiles.add(n); kitFiles[n] = p; });
const kitFile = name => templateFiles.has(String(name).split(' ')[0]);
const usedBy = {};
components.forEach(c => (c.mappings || []).forEach(m => { (usedBy[m] = usedBy[m] || []).push(c.id); }));

const outComponents = components.map(c => Object.assign({}, c, {
  categoryLabel: CATEGORIES[c.category],
  implementationLabel: IMPLEMENTATIONS[c.implementation],
  filesInKit: (c.files || []).filter(kitFile)
}));
const outMapping = mapping.map(m => Object.assign({}, m, { components: usedBy[m.id] || [], filesInKit: (m.files || []).filter(kitFile) }));

// Skills by use: catalog/src/skills.mjs joined with every skills/<id>/SKILL.md (validated here; written below).
const skillsCatalog = buildSkillsCatalog({ root: ROOT, categories: SKILL_CATEGORIES, entries: skillEntries, err });
// For the browser's prompt generator: `name` is the skill id (previews/app.js builds paths and commands from it).
const skills = skillsCatalog.skills
  .map(s => ({ name: s.id, title: s.name, description: s.description, categories: s.categories, badge: s.badge, summary: s.summary }))
  .sort((a, b) => a.name.localeCompare(b.name));
const promptTemplate = exists('skills/gas-ui-ux-builder/feature-prompt-template.md') ? read('skills/gas-ui-ux-builder/feature-prompt-template.md') : (err('missing skills/gas-ui-ux-builder/feature-prompt-template.md'), '');

// UI themes and starter pages: templates/sharable-app-templates/ui-options/
const { outputs: themeFiles, themes: themeList } = await themeOutputs({ root: ROOT, read, err });

if (errors.length) {
  console.error('Catalog validation failed:\n  ' + errors.join('\n  '));
  process.exit(1);
}

// ------------------------------------------------------------ outputs
const outputs = {};
const json = (description, items) => JSON.stringify({ description, generatedBy: 'tools/build-catalog.mjs (edit catalog/src/*.mjs, not this file)', verified: VERIFIED, count: items.length, items }, null, 2) + '\n';
outputs['catalog/components.json'] = json('UI components and patterns buildable with Google Apps Script, with implementation guidance.', outComponents);
outputs['catalog/ui-mapping.json'] = json('UI requirement → frontend + Apps Script implementation mapping.', outMapping);
outputs['catalog/capabilities.json'] = json('Apps Script services and platform capabilities.', capabilities);
outputs['catalog/integrations.json'] = json('External libraries, services, backends and alternatives.', integrations);

const data = { verified: VERIFIED, categories: CATEGORIES, implementations: IMPLEMENTATIONS, contexts: CONTEXTS, kitFiles: Object.fromEntries(Object.entries(kitFiles).sort((a, b) => a[1].localeCompare(b[1]))), components: outComponents, mapping: outMapping, capabilities, integrations, skills, skillCategories: skillsCatalog.categories, promptTemplate, planner: plannerData() };
outputs['previews/catalog-data.js'] = '// GENERATED by tools/build-catalog.mjs — do not edit. Loaded as a script so the browser works from file:// (fetch of local JSON is blocked).\nwindow.GAS_CATALOG = ' + JSON.stringify(data) + ';\n';

// ---- reference markdown
const link = d => `[${d.title}](${d.url})`;
const list = a => (a && a.length ? a.map(x => `- ${x}`).join('\n') : '- —');
const code = s => '`' + String(s).replace(/`/g, "'") + '`';
const ctx = c => Object.keys(CONTEXTS).map(k => `${k}: **${c[k]}**`).join(' · ');

let md = `# Component catalog\n\nGenerated from \`catalog/src/components.mjs\` (verified ${VERIFIED}). ${components.length} components. Open the visual browser at [previews/index.html](../previews/index.html).\n\n`;
md += 'Implementation types: ' + Object.entries(IMPLEMENTATIONS).map(([k, v]) => `**${k}** = ${v}`).join('; ') + '.\n\n';
for (const [cat, label] of Object.entries(CATEGORIES)) {
  const items = outComponents.filter(c => c.category === cat);
  if (!items.length) continue;
  md += `## ${label}\n\n| Component | Implementation | Contexts | Mockup |\n|---|---|---|---|\n`;
  items.forEach(c => { md += `| [${c.name}](#${c.id}) | ${c.implementation} | ${ctx(c.contexts)} | ${c.mockup ? `[open](../${c.mockup})` : 'limitation'} |\n`; });
  md += '\n';
  items.forEach(c => {
    md += `### <a id="${c.id}"></a>${c.name}\n\n${c.summary}\n\n**Problem:** ${c.problem}\n\n**UX:** ${c.ux}\n\n`;
    md += `**Implementation:** ${c.implementationLabel} · **Complexity:** ${c.complexity} · ${ctx(c.contexts)}\n\n`;
    md += `**Use when**\n${list(c.whenToUse)}\n\n**Avoid when**\n${list(c.whenNotToUse)}\n\n`;
    md += `**Apps Script services:** ${(c.services || []).join(', ') || '—'}\n\n**Server functions**\n${list((c.functions || []).map(code))}\n\n`;
    md += `**Client techniques**\n${list(c.client)}\n\n**Files:** ${(c.files || []).map(code).join(', ') || '—'}\n\n`;
    md += `**Connect to data**\n${list(c.connect)}\n\n**Make it production-ready**\n${list(c.production)}\n\n`;
    md += `**Limitations**\n${list(c.limitations)}\n\n**Security**\n${list(c.security)}\n\n**Performance**\n${list(c.performance)}\n\n`;
    md += c.mockup ? `**Mockup:** [${c.mockup}](../${c.mockup})\n\n` : `**No mockup:** ${c.limitationNote}\n\n`;
    md += `**Mappings:** ${(c.mappings || []).map(m => `[${m}](ui-mapping.md#${m})`).join(', ') || '—'}\n\n`;
    md += `**Recipes:** ${(c.recipes || []).map(r => `[${path.basename(r)}](../${r})`).join(', ') || '—'}\n\n**Docs:** ${(c.docs || []).map(link).join(' · ') || '—'}\n\n---\n\n`;
  });
}
outputs['reference/components.md'] = md;

let mm = `# UI → Apps Script implementation mapping\n\nGenerated from \`catalog/src/mapping.mjs\` (verified ${VERIFIED}). ${mapping.length} requirements.\nFiles marked ✓ exist in \`templates/\`; others are suggested names.\n\n`;
mm += '| UI or requirement | Frontend implementation | Apps Script implementation |\n|---|---|---|\n';
outMapping.forEach(m => { mm += `| [${m.requirement}](#${m.id}) | ${m.frontend.replace(/\|/g, '\\|')} | ${m.preferred.replace(/\|/g, '\\|')} |\n`; });
mm += '\n';
outMapping.forEach(m => {
  mm += `## <a id="${m.id}"></a>${m.requirement}\n\n- **Frontend:** ${m.frontend}\n- **Preferred:** ${m.preferred}\n- **Alternative:** ${m.alternative}\n- **When a different architecture is needed:** ${m.whenDifferent}\n`;
  mm += `- **Services:** ${(m.services || []).join(', ') || '—'}\n- **Methods:** ${(m.methods || []).map(code).join(', ') || '—'}\n- **Signatures:** ${(m.signatures || []).map(code).join('; ') || '—'}\n`;
  mm += `- **Files:** ${(m.files || []).map(f => code(f) + (kitFile(f) ? ' ✓' : '')).join(', ') || '—'}\n- **Auth:** ${m.auth}\n- **Scopes:** ${(m.scopes || []).map(code).join(', ') || '—'}\n`;
  mm += `- **Performance & quotas:** ${m.performance}\n- **Limitations:** ${m.limitations}\n- **Components:** ${(usedBy[m.id] || []).map(c => `[${c}](components.md#${c})`).join(', ') || '—'}\n`;
  mm += `- **Recipes:** ${(m.recipes || []).map(r => `[${path.basename(r)}](../${r})`).join(', ') || '—'}\n- **Docs:** ${(m.docs || []).map(link).join(' · ') || '—'}\n\n`;
});
outputs['reference/ui-mapping.md'] = mm;

let cm = `# Apps Script capability reference\n\nGenerated from \`catalog/src/capabilities.mjs\` (verified ${VERIFIED}).\n\n`;
capabilities.forEach(c => {
  cm += `## <a id="${c.id}"></a>${c.name}\n\n*${c.type}* — ${c.what}\n\n**When to use:** ${c.whenToUse}\n\n**Main methods**\n${list(c.mainMethods.map(code))}\n\n**Patterns**\n${list(c.patterns)}\n\n**Limitations**\n${list(c.limitations)}\n\n`;
  cm += `**Scopes:** ${(c.scopes || []).map(code).join(', ') || '—'}\n\n\`\`\`javascript\n${c.example}\n\`\`\`\n\n**Docs:** ${(c.docs || []).map(link).join(' · ')}\n\n`;
});
outputs['reference/capabilities.md'] = cm;

let im = `# Integrations, libraries & alternatives\n\nGenerated from \`catalog/src/integrations.mjs\` (verified ${VERIFIED}). Licenses and versions change — re-check before adopting and pin exact versions.\n\n`;
for (const kind of ['library', 'service', 'tool', 'backend', 'alternative']) {
  const items = integrations.filter(i => i.kind === kind);
  if (!items.length) continue;
  im += `## ${{ library: 'Frontend libraries', service: 'External services', tool: 'Tools & libraries for Apps Script', backend: 'Backends (when Apps Script is not enough)', alternative: 'Alternatives to an Apps Script UI' }[kind]}\n\n`;
  items.forEach(i => {
    im += `### <a id="${i.id}"></a>${i.name} — *${i.status}*\n\n${i.what}\n\n- **Integration:** ${i.integration}\n- **Contexts:** ${ctx(i.contexts)}\n- **License:** ${i.license}\n- **Security:** ${i.security}\n`;
    if (i.notes) im += `- **Notes:** ${i.notes}\n`;
    if (i.docs && i.docs.length) im += `- **Docs:** ${i.docs.map(link).join(' · ')}\n`;
    im += '\n';
  });
}
outputs['reference/integrations.md'] = im;

// ---- skills by use: the matrix, JSON and reference, plus the generated data blocks of the Skills Command Center
// (the panel's .gs inside the IIFE, the mockup's MOCK ROUTES script). The sharable-app-templates/core/ copies of
// SkillPanel.gs and SkillPanel.html are byte-for-byte mirrors of the templates/ originals.
outputs['SKILL-CATEGORIES.md'] = renderSkillCategoriesMd(skillsCatalog);
outputs['catalog/skills.json'] = skillsJson(skillsCatalog, { verified: VERIFIED });
outputs['reference/skills.md'] = renderSkillsReferenceMd(skillsCatalog);
const PANEL_GS = 'templates/sharable-app-templates/core/SkillPanel.gs';
const PANEL_HTML = 'templates/sharable-app-templates/core/SkillPanel.html';
const PANEL_MOCKUP = 'mockups/navigation/skills-panel.html';
try {
  const mockBlock = mockDataBlock(skillsCatalog);
  if (/<\/script/i.test(mockBlock) || /<\?/.test(mockBlock)) throw new Error('catalog/src/skills.mjs: a text contains "</script" or "<?", which would break the mockup or an HtmlService page');
  outputs[PANEL_GS] = replaceBlock(read(PANEL_GS), PANEL_START, PANEL_END, panelDataBlock(skillsCatalog), PANEL_GS);
  outputs[PANEL_MOCKUP] = replaceBlock(read(PANEL_MOCKUP), MOCK_START, MOCK_END, mockBlock, PANEL_MOCKUP);
} catch (e) {
  console.error('Skills panel generation failed: ' + e.message);
  process.exit(1);
}
outputs['sharable-app-templates/core/SkillPanel.gs'] = outputs[PANEL_GS];
outputs['sharable-app-templates/core/SkillPanel.html'] = read(PANEL_HTML);

// ---- production UI kit for HTML Service
const rawCss = read('mockups/shared/ui.css');
const css = rawCss.replace(/@import\s+["'][^"']*theme-tokens\.css["'];?\s*/g, '');
const js = read('mockups/shared/ui.js');
const charts = read('mockups/shared/charts.js');
const themeTokensCss = read('templates/sharable-app-templates/ui-options/theme-tokens.css');
for (const [n, s] of [['ui.css', css], ['ui.js', js], ['charts.js', charts], ['theme-tokens.css', themeTokensCss]]) {
  if (s.includes('<?')) { console.error(`${n} contains "<?" which HtmlService would treat as a scriptlet.`); process.exit(1); }
  if (/<\/script/i.test(s)) { console.error(`${n} contains "</script" which would end the inline script.`); process.exit(1); }
}
// Production pages generated from the mockups (tools/lib/pages.mjs).
Object.assign(outputs, pageFiles);

outputs['templates/frontend/UiKit.html'] = '<!-- GENERATED by tools/build-catalog.mjs from mockups/shared/ui.css, ui.js and charts.js. Do not edit here.\n     Include once per page with a force-printing include(\'UiKit\') scriptlet in <head> (see Index.html).\n     It contains no scriptlets, so it is safe as a plain file. -->\n<style>\n' + themeTokensCss + '\n' + css + '</style>\n<script>\n' + js + '\n' + charts + '</script>\n';

// The app maker's page preview: the real server files and RecordsPage (with this run's UiKit).
Object.assign(outputs, quoteCashOutputs(read, outputs['templates/frontend/UiKit.html']));
outputs['previews/page-preview.js'] = buildPagePreview(outputs['templates/frontend/UiKit.html']);

// UI themes and starter pages (templates/sharable-app-templates/ui-options/)
Object.assign(outputs, themeFiles);

// ------------------------------------------------------------ write or check
const stale = [];
for (const [file, content] of Object.entries(outputs)) {
  const current = exists(file) ? read(file) : null;
  if (current === content) continue;
  if (CHECK) stale.push(file);
  else { fs.mkdirSync(path.dirname(rel(file)), { recursive: true }); fs.writeFileSync(rel(file), content); console.log('wrote', file); }
}
if (CHECK) {
  if (stale.length) { console.error('Stale generated files (run node tools/build-catalog.mjs):\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log(`catalog OK: ${components.length} components, ${mapping.length} mappings, ${capabilities.length} capabilities, ${integrations.length} integrations, ${skillsCatalog.skills.length} skills in ${skillsCatalog.categories.length} use-wise categories, ${themeList.length} UI themes; ${Object.keys(DOC).length} doc links`);
}
