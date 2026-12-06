// The skills-by-use catalog: catalog/src/skills.mjs (categories, when/how to use, prompts) joined with each
// skills/<id>/SKILL.md frontmatter (name, description). Used by tools/build-catalog.mjs, which validates the
// data and writes SKILL-CATEGORIES.md, catalog/skills.json, reference/skills.md, the generated data block in
// templates/sharable-app-templates/core/SkillPanel.gs (+ its mirror) and the MOCK data block in
// mockups/navigation/skills-panel.html. `build-catalog --check` fails while any of them is stale.

import fs from 'node:fs';
import path from 'node:path';

/** Markers of the generated block inside SkillPanel.gs (inside the IIFE, two-space indent). */
export const PANEL_START = '  // === GENERATED: skills catalog — do not edit; edit catalog/src/skills.mjs and run node tools/build-catalog.mjs ===';
export const PANEL_END = '  // === /GENERATED ===';
/** Markers of the generated block inside the skills-panel mockup's MOCK ROUTES script. */
export const MOCK_START = '  /* === GENERATED: skills catalog — do not edit; edit catalog/src/skills.mjs and run node tools/build-catalog.mjs === */';
export const MOCK_END = '  /* === /GENERATED === */';
/** Quick actions SkillPanel.gs executes (executeAction). A skill's quickAction must be one of these or null. */
export const QUICK_ACTIONS = ['openCompanySetup', 'syncAppIds', 'copyShareLink', 'runSetupDatabase', 'runPreflightCheck', 'exportCatalogToSheet', 'openAppMaker'];

const LIMITS = { summary: 200, whenToUse: [2, 4], howToUse: [3, 6], categories: [1, 3] };

/** Reads name + description from a SKILL.md frontmatter. */
export function skillFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const get = k => { const x = m && new RegExp('^' + k + ':\\s*(.*)$', 'm').exec(m[1]); return x ? x[1].trim().replace(/^["']|["']$/g, '') : ''; };
  return { name: get('name'), description: get('description') };
}

/**
 * Joins the entries with the skill folders and validates them.
 * @param {{root:string, categories:Array, entries:Array, err:(msg:string)=>void}} o
 * @returns {{categories:Array, skills:Array}} categories with `count`; skills in entry order with name, description, path
 */
export function buildSkillsCatalog({ root, categories, entries, err }) {
  const rel = (...p) => path.join(root, ...p);
  const dirs = fs.readdirSync(rel('skills')).filter(d => fs.existsSync(rel('skills', d, 'SKILL.md'))).sort();
  const catIds = new Set(categories.map(c => c.id));
  const seen = new Set();
  const skills = [];
  for (const e of entries) {
    const who = `catalog/src/skills.mjs: ${e.id || '(no id)'}`;
    if (!e.id) { err('catalog/src/skills.mjs: entry without id'); continue; }
    if (seen.has(e.id)) err(`${who}: duplicate entry`);
    seen.add(e.id);
    if (!dirs.includes(e.id)) err(`${who}: no skills/${e.id}/SKILL.md (remove the entry or add the skill folder)`);
    const cats = Array.isArray(e.categories) ? e.categories : [];
    if (cats.length < LIMITS.categories[0] || cats.length > LIMITS.categories[1]) err(`${who}: ${cats.length} categories (allowed ${LIMITS.categories.join('–')})`);
    cats.forEach(c => { if (!catIds.has(c)) err(`${who}: unknown category ${c}`); });
    if (new Set(cats).size !== cats.length) err(`${who}: repeated category`);
    for (const k of ['title', 'badge', 'summary', 'prompt']) if (!e[k] || typeof e[k] !== 'string') err(`${who}: missing ${k}`);
    if (e.summary && e.summary.length > LIMITS.summary) err(`${who}: summary ${e.summary.length} chars (max ${LIMITS.summary})`);
    const len = (k, [lo, hi]) => { const n = Array.isArray(e[k]) ? e[k].length : 0; if (n < lo || n > hi) err(`${who}: ${k} has ${n} items (allowed ${lo}–${hi})`); };
    len('whenToUse', LIMITS.whenToUse);
    len('howToUse', LIMITS.howToUse);
    if (!Array.isArray(e.inputs) || !e.inputs.length) err(`${who}: inputs must list at least one input`);
    if (!Array.isArray(e.keyFiles) || !e.keyFiles.length) err(`${who}: keyFiles must name at least one kit file`);
    (e.keyFiles || []).forEach(f => { if (!fs.existsSync(rel(f.replace(/\/$/, '')))) err(`${who}: keyFiles entry not found: ${f}`); });
    if (e.prompt && !e.prompt.includes(e.id)) err(`${who}: prompt must name the skill (${e.id}) so the agent loads it`);
    if (e.quickAction != null && !QUICK_ACTIONS.includes(e.quickAction)) err(`${who}: unknown quickAction ${e.quickAction} (SkillPanel.gs executes ${QUICK_ACTIONS.join(', ')})`);
    const fm = dirs.includes(e.id) ? skillFrontmatter(fs.readFileSync(rel('skills', e.id, 'SKILL.md'), 'utf8')) : { name: e.id, description: '' };
    if (dirs.includes(e.id) && fm.name !== e.id) err(`skills/${e.id}/SKILL.md: frontmatter name ${fm.name} differs from the folder`);
    skills.push({
      id: e.id, name: e.title, badge: e.badge, categories: cats, summary: e.summary, description: fm.description,
      whenToUse: e.whenToUse || [], howToUse: e.howToUse || [], inputs: e.inputs || [], keyFiles: e.keyFiles || [],
      quickAction: e.quickAction || null, promptTemplate: e.prompt, path: `skills/${e.id}/SKILL.md`
    });
  }
  dirs.filter(d => !seen.has(d)).forEach(d => err(`skills/${d}: no entry in catalog/src/skills.mjs — add one (categories, when/how to use, key files, prompt); see AGENTS.md "Add a skill"`));
  const outCategories = categories.map(c => Object.assign({}, c, { count: skills.filter(s => s.categories.includes(c.id)).length }));
  return { categories: outCategories, skills };
}

/** The nested tree the panel HTML and the mockup consume: each category with the skills listed under it. */
export function categoryTree({ categories, skills }) {
  return categories.map(c => Object.assign({}, c, { skills: skills.filter(s => s.categories.includes(c.id)) }));
}

/** GitHub-style heading anchor, exactly as the static test's link checker (anchorsOf) computes it. */
export function slug(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-');
}

const code = s => '`' + String(s).replace(/`/g, "'") + '`';
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/** SKILL-CATEGORIES.md — the nine use-wise categories matrix. */
export function renderSkillCategoriesMd(cat) {
  const tree = categoryTree(cat);
  const n = cat.skills.length;
  const multi = cat.skills.filter(s => s.categories.length > 1).length;
  const L = [];
  L.push('# Google Apps Script skills — the nine use-wise categories');
  L.push('');
  L.push('<!-- GENERATED by tools/build-catalog.mjs from catalog/src/skills.mjs and skills/*/SKILL.md. Do not edit here; edit catalog/src/skills.mjs and rebuild. -->');
  L.push('');
  L.push(`Every one of the **${n} specialized skills** in [skills/](skills/) (plus the master skill \`google-apps-script\` in [SKILL.md](SKILL.md)) is listed under the use it serves; a skill that serves several uses appears in each of them. The same list exists as buttons — the Skills Command Center (\`templates/sharable-app-templates/core/SkillPanel.gs\` + \`SkillPanel.html\` inside Google Sheets, mockup \`mockups/navigation/skills-panel.html\`) — and as data ([catalog/skills.json](catalog/skills.json), [reference/skills.md](reference/skills.md)). All of them are generated from one source, \`catalog/src/skills.mjs\`.`);
  L.push('');
  L.push('Use this page to pick a skill by **what you are doing**; [SKILL.md](SKILL.md) routes by task, [SKILL-AND-RECIPE-GUIDE.md](SKILL-AND-RECIPE-GUIDE.md) by stage and recipe. Each skill opens with `skills/<id>/SKILL.md`; where the skills are installed it is also a command (`/gas-project-audit` in Claude Code, `$gas-project-audit` in Codex — see [AGENT-SETUP.md](AGENT-SETUP.md)).');
  L.push('');
  L.push('## Quick navigation');
  L.push('');
  tree.forEach((c, i) => L.push(`${i + 1}. [${c.icon} ${i + 1}. ${c.name}](#${slug(`${i + 1}. ${c.name}`)}) — ${c.count} skills`));
  L.push(`${tree.length + 1}. [Skill → categories index](#${slug(`${tree.length + 1}. Skill → categories index`)})`);
  L.push('');
  tree.forEach((c, i) => {
    L.push('---');
    L.push('');
    L.push(`## ${i + 1}. ${c.name}`);
    L.push('');
    L.push(`**Purpose:** ${c.purpose}`);
    L.push('');
    L.push('| Skill | What it does | Use it when | Key files & tools |');
    L.push('|---|---|---|---|');
    c.skills.forEach(s => L.push(`| ${code(s.id)} ([SKILL.md](${s.path})) | ${cell(s.summary)} | ${cell(s.whenToUse[0] || '')} | ${s.keyFiles.map(code).join(', ')} |`));
    L.push('');
  });
  L.push('---');
  L.push('');
  L.push(`## ${tree.length + 1}. Skill → categories index`);
  L.push('');
  L.push('| Skill | Badge | Categories |');
  L.push('|---|---|---|');
  [...cat.skills].sort((a, b) => a.id.localeCompare(b.id)).forEach(s => {
    const names = s.categories.map(id => { const c = cat.categories.find(x => x.id === id); return c ? `${c.icon} ${c.name}` : id; });
    L.push(`| ${code(s.id)} | ${cell(s.badge)} | ${names.join(' · ')} |`);
  });
  L.push('');
  L.push(`## ${tree.length + 2}. Summary by the numbers`);
  L.push('');
  L.push(`- **Specialized skills:** ${n} (plus the master skill = ${n + 1} in total); ${multi} of them serve more than one use.`);
  L.push(`- **Categories:** ${tree.length} — ${tree.map(c => `${c.name} (${c.count})`).join(', ')}.`);
  L.push('- **Same data everywhere:** this page, the in-sheet Skills Command Center, `catalog/skills.json` and `reference/skills.md` are built from `catalog/src/skills.mjs` by `node tools/build-catalog.mjs`; `--check` fails when any of them is stale.');
  L.push('- **Works in every agent:** Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot ([AGENT-SETUP.md](AGENT-SETUP.md)).');
  L.push('');
  return L.join('\n');
}

/** reference/skills.md — the same catalog as readable Markdown, one section per skill. */
export function renderSkillsReferenceMd(cat) {
  const tree = categoryTree(cat);
  const L = [];
  L.push('# Skills reference');
  L.push('');
  L.push('<!-- GENERATED by tools/build-catalog.mjs from catalog/src/skills.mjs and skills/*/SKILL.md. Do not edit here. -->');
  L.push('');
  L.push(`${cat.skills.length} specialized skills with their use-wise categories, when and how to use each, inputs, key kit files and the agent prompt the Skills Command Center copies. The matrix by category is [SKILL-CATEGORIES.md](../SKILL-CATEGORIES.md); the routing table by task is [SKILL.md](../SKILL.md).`);
  L.push('');
  L.push('## By category');
  L.push('');
  tree.forEach(c => L.push(`- ${c.icon} **${c.name}** (${c.count}): ${c.skills.map(s => `[${s.id}](#${slug(s.id)})`).join(', ')}`));
  L.push('');
  L.push('## Skills');
  L.push('');
  [...cat.skills].sort((a, b) => a.id.localeCompare(b.id)).forEach(s => {
    const names = s.categories.map(id => { const c = cat.categories.find(x => x.id === id); return c ? `${c.icon} ${c.name}` : id; });
    L.push(`### ${s.id}`);
    L.push('');
    L.push(`**${s.name}** · ${s.badge} · ${names.join(' · ')} · [SKILL.md](../${s.path})`);
    L.push('');
    L.push(s.description || s.summary);
    L.push('');
    L.push(`- **In short:** ${s.summary}`);
    L.push(`- **Use it when:** ${s.whenToUse.join('; ')}.`);
    L.push(`- **How:** ${s.howToUse.join(' ')}`);
    L.push(`- **Inputs:** ${s.inputs.join('; ')}.`);
    L.push(`- **Key files:** ${s.keyFiles.map(code).join(', ')}.`);
    if (s.quickAction) L.push(`- **Quick action in the panel:** ${code(s.quickAction)}.`);
    L.push(`- **Agent prompt:** ${s.promptTemplate}`);
    L.push('');
  });
  return L.join('\n');
}

/** One object per line: compact, still diffable, and valid in V8 (Apps Script) as well as in the browser. */
const literal = (keyword, name, items, pad) => `${pad}${keyword} ${name} = [\n${items.map(x => pad + '  ' + JSON.stringify(x)).join(',\n')}\n${pad}];`;

/** The generated block for SkillPanel.gs: two `var` literals inside the IIFE (not top-level globals). */
export function panelDataBlock(cat) {
  const cats = cat.categories.map(c => ({ id: c.id, name: c.name, icon: c.icon, tagline: c.tagline, purpose: c.purpose }));
  return [
    PANEL_START,
    `  // ${cat.skills.length} skills, ${cats.length} categories. Nested per category at call time by catalogTree_().`,
    literal('var', 'SKILL_CATEGORIES', cats, '  '),
    literal('var', 'SKILLS', cat.skills, '  '),
    PANEL_END
  ].join('\n');
}

/** The generated block for the mockup's MOCK ROUTES script: the same lists, without the long descriptions. */
export function mockDataBlock(cat) {
  const cats = cat.categories.map(c => ({ id: c.id, name: c.name, icon: c.icon, tagline: c.tagline, purpose: c.purpose }));
  const skills = cat.skills.map(s => { const o = Object.assign({}, s); delete o.description; return o; });
  return [
    MOCK_START,
    literal('const', 'MOCK_SKILL_CATEGORIES', cats, '  '),
    literal('const', 'MOCK_SKILLS', skills, '  '),
    MOCK_END
  ].join('\n');
}

/** Replaces the lines between two marker lines (markers kept). Throws when a marker is missing. */
export function replaceBlock(text, start, end, body, file) {
  const lines = text.split('\n');
  const i = lines.findIndex(l => l.replace(/\r$/, '') === start);
  const j = lines.findIndex(l => l.replace(/\r$/, '') === end);
  if (i === -1 || j === -1 || j < i) throw new Error(`${file}: generated-block markers not found (expected a line "${start.trim()}" followed later by "${end.trim()}")`);
  return lines.slice(0, i).concat(body.split('\n'), lines.slice(j + 1)).join('\n');
}

/** catalog/skills.json payload (items + categories). */
export function skillsJson(cat, { verified }) {
  return JSON.stringify({
    description: 'The kit\'s skills segregated by use (nine use-wise categories): when and how to use each, inputs, key files and the agent prompt.',
    generatedBy: 'tools/build-catalog.mjs (edit catalog/src/skills.mjs and skills/*/SKILL.md, not this file)',
    verified, count: cat.skills.length, categories: cat.categories, items: cat.skills
  }, null, 2) + '\n';
}
