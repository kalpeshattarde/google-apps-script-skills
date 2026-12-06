// Static checks of the deliverables (no browser, no Google account):
// generated files are fresh, JSON/manifest/skill structure is valid, every
// relative link resolves, and no unsafe patterns or secrets slipped in.
// Run: node --test "tests/*.test.mjs"   (or node tests/run-all.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib/load-gs.mjs';
import { TEMPLATE_MOCKUPS, templateMockupDrift } from '../tools/lib/pages.mjs';

const rel = (...p) => path.join(ROOT, ...p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const SKIP_DIRS = new Set(['node_modules', '.git', 'backup', 'dist']);
function walk(dir, filter, out = []) {
  for (const f of fs.readdirSync(rel(dir), { withFileTypes: true })) {
    const p = dir ? dir + '/' + f.name : f.name;
    if (f.isDirectory()) { if (!SKIP_DIRS.has(f.name)) walk(p, filter, out); }
    else if (filter(p)) out.push(p);
  }
  return out;
}
const node = (...args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });

// ------------------------------------------------------------ generated outputs
test('catalog outputs are up to date and references resolve (build-catalog --check)', () => {
  const r = node('tools/build-catalog.mjs', '--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// The hand-written templates are not generated from their mockups: the mockups run the templates' own code,
// and this keeps the two the same.
test('hand-written templates and their mockups run the same code (TEMPLATE_MOCKUPS)', () => {
  const problems = TEMPLATE_MOCKUPS.flatMap(spec => templateMockupDrift(spec, read));
  assert.deepEqual(problems, [], problems.join('\n'));
  assert.deepEqual(TEMPLATE_MOCKUPS.map(s => s.template).sort(), ['AppShell.html', 'Index.html', 'RecordsPage.html', 'Sidebar.html'], 'every hand-written page file has its mockup');
  // A change on one side only is noticed, for each part that is compared.
  const changed = (file, from, to) => (p) => (p === file ? read(p).replace(from, () => to) : read(p));
  const drift = (template, file, from, to) => templateMockupDrift(TEMPLATE_MOCKUPS.find(s => s.template === template), changed(file, from, to)).join('\n');
  assert.match(drift('RecordsPage.html', 'templates/frontend/RecordsPage.html', 'const SHOWN = [', 'const SHOWN = [\'x\', '), /PAGE LOGIC block is not the template's script/);
  assert.match(drift('Index.html', 'templates/frontend/App.html', "title: 'Background jobs'", "title: 'Jobs'"), /PAGE LOGIC block is not the template's script/);
  assert.match(drift('RecordsPage.html', 'templates/frontend/RecordsPage.html', '.rp-find { margin-bottom: 6px; }', '.rp-find { margin-bottom: 8px; }'), /<style> is not one of the mockup's/);
  assert.match(drift('Index.html', 'mockups/navigation/web-app.html', '>Customers</span></a>', '>Clients</span></a>'), /body markup differs/);
  assert.match(drift('Sidebar.html', 'templates/frontend/Sidebar.html', 'Refresh selection</button>', 'Refresh</button>'), /content of the template's <main> is not in the mockup/);
  assert.equal(drift('Index.html', 'mockups/navigation/web-app.html', '<body>', '<body>\n<!-- MOCKUP ONLY: demo -->\n<p>demo</p>\n<!-- /MOCKUP ONLY -->'), '', 'MOCKUP ONLY blocks are left out of the comparison');
});

test('standalone bundle is up to date (build-standalone --check)', () => {
  const r = node('tools/build-standalone.mjs', '--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('standalone per-page files are up to date (build-standalone-mockups --check)', () => {
  const r = node('tools/build-standalone-mockups.mjs', '--check');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  // Spot-check self-containment: a mockup and a template preview must carry no
  // unresolved shared refs or Apps Script scriptlets once generated.
  const mockup = read('dist/standalone/mockups/dashboards/dashboard-kpi.html');
  assert.ok(!/\.\.\/shared\//.test(mockup), 'standalone mockup still references ../shared/');
  const tpl = read('dist/standalone/templates/Index.html');
  assert.ok(!/<\?[=!]/.test(tpl), 'template preview still has an Apps Script scriptlet');
  assert.ok(/MockServer/.test(tpl) && /google\.script/.test(tpl), 'template preview missing its mock backend');
});

test('catalog JSON files parse and counts match items', () => {
  for (const f of ['components', 'ui-mapping', 'capabilities', 'integrations']) {
    const j = JSON.parse(read(`catalog/${f}.json`));
    assert.ok(Array.isArray(j.items) && j.items.length > 0, f);
    assert.equal(j.count, j.items.length, f);
    assert.match(j.verified, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('every component with a mockup points at an existing file; the rest explain why', () => {
  const { items } = JSON.parse(read('catalog/components.json'));
  for (const c of items) {
    if (c.mockup) assert.ok(fs.existsSync(rel(c.mockup)), `${c.id}: ${c.mockup}`);
    else assert.ok(c.limitationNote && c.limitationNote.length > 20, `${c.id}: needs limitationNote`);
  }
});

// ------------------------------------------------------------ skills & plugin
test('plugin manifest and skills have valid structure', () => {
  const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
  assert.equal(plugin.name, 'gas');
  assert.ok(plugin.description && plugin.version);
  // Claude Code marketplace (code.claude.com/docs/en/plugin-marketplaces): the entry name must equal
  // the plugin.json name, and a relative source is written from the repo root without "..".
  const market = JSON.parse(read('.claude-plugin/marketplace.json'));
  assert.ok(market.name && market.owner && market.owner.name && Array.isArray(market.plugins), 'marketplace.json needs name, owner.name, plugins');
  assert.equal(market.plugins.length, 1);
  assert.equal(market.plugins[0].name, plugin.name, 'marketplace entry name must match plugin.json');
  assert.equal(market.plugins[0].source, './');
  const fm = text => {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
    assert.ok(m, 'frontmatter missing');
    const get = k => { const x = new RegExp('^' + k + ':\\s*(.*)$', 'm').exec(m[1]); return x ? x[1].trim() : ''; };
    const keys = [...m[1].matchAll(/^([A-Za-z][\w-]*):/gm)].map(x => x[1]);
    return { name: get('name'), description: get('description'), keys, body: text.slice(m[0].length), lines: text.split(/\r?\n/).length };
  };
  // Agent Skills standard (agentskills.io/specification): only these frontmatter keys, so the
  // skills load in every agent (Claude Code's docs: other keys fail outside Claude Code).
  const STANDARD_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];
  const portable = (label, s) => {
    assert.deepEqual(s.keys.filter(k => !STANDARD_KEYS.includes(k)), [], `${label}: non-standard frontmatter keys`);
    assert.match(s.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${label}: name must be lowercase letters, digits and single hyphens`);
    assert.ok(s.name.length <= 64, `${label}: name longer than 64`);
    // Spec max is 1024; the kit keeps 400 because every description is always in context.
    assert.ok(s.description.length >= 80 && s.description.length <= 400, `${label}: description length ${s.description.length} (80–400)`);
    assert.ok(s.lines <= 500, `${label}: ${s.lines} lines (spec: keep SKILL.md under 500)`);
    assert.ok(!/\$\{CLAUDE_/.test(s.body), `${label}: uses a Claude-only variable; use the portable kit-root line`);
  };
  const root = fm(read('SKILL.md'));
  assert.equal(root.name, 'google-apps-script');
  portable('SKILL.md', root);
  const dirs = fs.readdirSync(rel('skills')).filter(d => fs.statSync(rel('skills', d)).isDirectory());
  assert.ok(dirs.length >= 27, 'expected at least 27 skills, found ' + dirs.length);
  // Both directions: every folder is routed (loop below) and every route names an existing skill.
  const routed = [...new Set([...root.body.matchAll(/skills\/([a-z0-9-]+)\/SKILL\.md/g)].map(m => m[1]))];
  assert.deepEqual(routed.filter(r => !dirs.includes(r)), [], 'root SKILL.md routes to skills that do not exist');
  const readme = read('README.md');
  assert.deepEqual(dirs.filter(d => !readme.includes('`' + d + '`')), [], 'README.md skills table misses some skills');
  for (const d of dirs) {
    const s = fm(read(`skills/${d}/SKILL.md`));
    assert.equal(s.name, d, `skills/${d}: name must match folder`);
    portable(`skills/${d}`, s);
    assert.ok(s.body.trim().length > 400, `skills/${d}: body too short`);
    assert.ok(root.body.includes(`skills/${d}/SKILL.md`), `root SKILL.md does not route to ${d}`);
    // Installed side by side the kit is ../google-apps-script/; inside this repo it is ../../
    assert.ok(s.body.includes('Kit root: `../google-apps-script/`'), `skills/${d}: missing the portable kit-root line`);
    assert.ok(!/\/gas:/.test(s.body), `skills/${d}: names a /gas: plugin command; name the skill instead`);
    for (const f of fs.readdirSync(rel('skills', d)).filter(f => f.endsWith('.md'))) {
      assert.ok(!/\$\{CLAUDE_/.test(read(`skills/${d}/${f}`)), `skills/${d}/${f}: uses a Claude-only variable`);
    }
  }
});

test('every kit path a skill names in backticks exists', () => {
  // `templates/data/LegacyMigration.gs`, `tools/sheet-intake.mjs`… — a renamed file must not leave skills pointing nowhere.
  // "recipes/17" is shorthand for recipe 17; placeholders (<app>, …) and globs are skipped.
  const missing = [];
  for (const d of fs.readdirSync(rel('skills')).filter(x => fs.statSync(rel('skills', x)).isDirectory())) {
    for (const f of fs.readdirSync(rel('skills', d)).filter(x => x.endsWith('.md'))) {
      for (const m of read(`skills/${d}/${f}`).matchAll(/`((?:templates|tools|tests|recipes|skills|mockups|previews|catalog|research|reference)\/[^`\s]+?)`/g)) {
        const p = m[1].replace(/[),.:;]+$/, '');
        if (/[<>{}*…|]/.test(p) || /^recipes\/\d+$/.test(p)) continue;
        if (!fs.existsSync(rel(p))) missing.push(`skills/${d}/${f}: ${p}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

// ------------------------------------------------------------ links
/** Heading anchors as GitHub renders them (github-slugger rules, duplicates get -1, -2 …). */
const slugCache = {};
function anchorsOf(file) {
  if (slugCache[file]) return slugCache[file];
  const out = new Set(), seen = {};
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/```[\s\S]*?```/g, '');
  for (const m of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    let s = m[1].replace(/<a\s+(?:id|name)="[^"]*"\s*><\/a>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-');
    if (seen[s] !== undefined) { seen[s]++; s += '-' + seen[s]; } else seen[s] = 0;
    out.add(s);
  }
  for (const m of text.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) out.add(m[1].toLowerCase()); // explicit HTML anchors
  return (slugCache[file] = out);
}

test('every #anchor link into a Markdown file matches a heading', () => {
  const broken = [];
  for (const f of walk('', p => p.endsWith('.md'))) {
    const text = read(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]*#[^)\s]+)\)/g)) {
      const [file, frag] = m[1].split('#');
      if (/^https?:/i.test(file)) continue;
      const target = file ? path.resolve(path.dirname(rel(f)), decodeURIComponent(file)) : rel(f);
      if (!target.endsWith('.md') || !fs.existsSync(target)) continue; // missing files are reported by the link test
      if (!anchorsOf(target).has(decodeURIComponent(frag).toLowerCase())) broken.push(`${f} → ${m[1]}`);
    }
  }
  assert.deepEqual(broken, [], 'broken anchors:\n' + broken.join('\n'));
});

test('every relative link in Markdown and HTML resolves to a file', () => {
  const broken = [];
  const files = walk('', p => /\.(md|html)$/.test(p) && !p.startsWith('reference/'))
    .concat(walk('reference', p => p.endsWith('.md')));
  for (const f of files) {
    let text = read(f);
    const targets = [];
    if (f.endsWith('.md')) {
      text = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, ''); // links inside code are examples
      for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) targets.push(m[1]);
    } else {
      const markup = text.replace(/<script[\s\S]*?<\/script>/gi, '');
      for (const m of markup.matchAll(/\s(?:href|src)="([^"]+)"/g)) targets.push(m[1]);
    }
    for (const t of targets) {
      if (/^(https?:|mailto:|data:|#|javascript:)/i.test(t) || t.includes('<?') || t.includes('{{')) continue;
      const clean = decodeURIComponent(t.split('#')[0].split('?')[0]);
      if (!clean) continue;
      const target = path.resolve(path.dirname(rel(f)), clean);
      if (!fs.existsSync(target)) broken.push(`${f} → ${t}`);
    }
  }
  assert.deepEqual(broken, [], 'broken links:\n' + broken.join('\n'));
});

// ------------------------------------------------------------ security scan
test('no innerHTML/outerHTML/insertAdjacentHTML/document.write with data in kit code', () => {
  const hits = [];
  // Generated data files are skipped: catalog-data.js, and page-preview.js, which holds UiKit.html and the .gs
  // sources as strings — their own files are scanned here (or are server code, which builds no HTML).
  const files = walk('', p => /\.(html|js)$/.test(p) && /^(previews|mockups|templates)\//.test(p) && !p.endsWith('catalog-data.js') && !p.endsWith('page-preview.js'));
  for (const f of files) {
    read(f).split('\n').forEach((line, i) => {
      if (/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write/.test(line)) hits.push({ file: f, line: i + 1, code: line.trim() });
    });
  }
  // Allowed sinks (ui.js, copied into UiKit.html): UI.h's `html:` option for trusted static markup,
  // and UI.icon, which only inserts strings from its own ICONS table.
  const TRUSTED = [/el\.innerHTML = v; \/\/ trusted, static markup only$/, /span\.innerHTML = '<svg viewBox="0 0 24 24"[^']*' \+ path \+ '<\/svg>';$/];
  const unexpected = hits
    .filter(x => !(/^(mockups\/shared\/ui\.js|templates\/frontend\/UiKit\.html)$/.test(x.file) && TRUSTED.some(re => re.test(x.code))))
    .map(x => `${x.file}:${x.line}: ${x.code.slice(0, 140)}`);
  assert.deepEqual(unexpected, [], unexpected.join('\n'));
});

test('HTML templates only force-print include() partials, and no scriptlets hide in comments', () => {
  for (const f of walk('templates', p => p.endsWith('.html'))) {
    const text = read(f);
    for (const m of text.matchAll(/<\?!=\s*([^?]*)\?>/g)) assert.match(m[1].trim(), /^include\('[A-Za-z]+'\);?$/, `${f}: ${m[0]}`);
    // HtmlService evaluates scriptlets even inside <!-- comments -->.
    for (const c of text.matchAll(/<!--[\s\S]*?-->/g)) assert.ok(!c[0].includes('<?'), `${f}: scriptlet syntax inside an HTML comment`);
  }
});

test('no secrets, tokens or real personal data in the kit', () => {
  const hits = [];
  const files = walk('', p => /\.(gs|js|mjs|html|md|json)$/.test(p) && !/^(?:apps\/[^/]+\/)?tests\//.test(p) && !p.endsWith('catalog-data.js'));
  const patterns = [
    [/sk-ant-[A-Za-z0-9_-]{20,}/, 'Anthropic key'], [/AIza[0-9A-Za-z_-]{35}/, 'Google API key'], [/rzp_(live|test)_[A-Za-z0-9]{10,}/, 'Razorpay key'],
    [/EAA[A-Za-z0-9]{40,}/, 'Meta token'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'], [/ya29\.[0-9A-Za-z_-]{20,}/, 'OAuth token'],
    [/\bghp_[A-Za-z0-9]{30,}/, 'GitHub token'], [/\bxox[bpas]-[A-Za-z0-9-]{10,}/, 'Slack token']
  ];
  for (const f of files) {
    const text = read(f);
    for (const [re, label] of patterns) if (re.test(text)) hits.push(`${f}: ${label}`);
  }
  assert.deepEqual(hits, [], hits.join('\n'));
  // Sample data uses reserved example domains and the fake 9100000xxxxx phone range only.
  for (const f of walk('mockups', p => p.endsWith('.js') || p.endsWith('.html'))) {
    const emails = read(f).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    // WhatsApp chat ids (digits@c.us, digits@g.us) look like addresses but are not e-mail.
    const real = emails.filter(e => !/@(example\.(com|org|net)|[a-z-]+\.example)$/i.test(e) && !/^[0-9-]+@[cg]\.us$/.test(e));
    assert.deepEqual(real, [], `${f}: non-example emails`);
  }
});

test('.gs files have no top-level cross-file references (static heuristic)', () => {
  const hits = [];
  for (const f of walk('templates', p => p.endsWith('.gs'))) {
    read(f).split('\n').forEach((line, i) => {
      if (/^class\s+\w+\s+extends\s+(?!Error\b)/.test(line)) hits.push(`${f}:${i + 1}: ${line.trim()}`);
      if (/^[A-Z_][A-Z0-9_]*\.[A-Za-z_]+\s*=/.test(line)) hits.push(`${f}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(hits, [], hits.join('\n'));
});
