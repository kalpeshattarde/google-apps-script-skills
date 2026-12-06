// UI theme options (templates/sharable-app-templates/ui-options/).
//
// One file is the source of truth: theme-tokens.css — ten presets, each a complete set of --theme-* tokens,
// light presets optionally followed by a dark block. Everything else is derived from it by
// `node tools/build-catalog.mjs` (see themeOutputs below):
//   - the generated blocks inside ThemeStudio.html (the tokens inline, the preset data, the starter skeleton),
//   - one self-contained starter page per preset (starter-NN-<preset>.html),
//   - reference/ui-ux-templates-guide.md (the presets with their measured contrast).
//
// Why generated: the first version of this folder kept five hand-made copies (token file, studio, four starters,
// README, guide). They disagreed on how many presets exist, and one broken CSS line was pasted into all four
// starters. With one source, a fix or a new preset reaches every file, and --check fails while any copy is stale.
//
// The validator measures contrast instead of trusting the eye: a preset that puts light-grey text on white, or
// white text on a bright gradient, fails the build with the pair and its ratio.
import fs from 'node:fs';
import path from 'node:path';

export const THEME_DIR = 'templates/sharable-app-templates/ui-options';
export const TOKENS_FILE = THEME_DIR + '/theme-tokens.css';
export const STUDIO_FILE = THEME_DIR + '/ThemeStudio.html';
export const GUIDE_FILE = 'reference/ui-ux-templates-guide.md';

/** Card styles: class `card-style-<id>` on <body>. The CSS for each lives in ThemeStudio.html (page styles). */
export const CARD_STYLES = [
  { id: 'flat', label: 'Flat', note: 'Hairline border, no shadow. The quietest option; best for dense admin screens.' },
  { id: 'elevated', label: 'Elevated', note: 'Soft shadow and a brand strip along the top edge of each KPI card.' },
  { id: 'glass', label: 'Glass', note: 'Translucent card with a blurred backdrop and an inner highlight. Needs a page background with some colour in it to show.' },
  { id: 'gradient-border', label: 'Gradient border', note: 'The brand gradient drawn as the card border.' },
  { id: 'cyber', label: 'Cut corners', note: 'Two clipped corners, a brand-coloured outline and monospace labels.' },
  { id: 'gold', label: 'Hairline accent', note: 'Thin accent-coloured border, a faint sheen and display numerals.' },
  { id: 'brutalist', label: 'Hard shadow', note: 'Thick border in the text colour and an unblurred offset shadow.' },
  { id: 'clay', label: 'Soft 3D', note: 'Large radius with inner light and shade, like a pressed pillow.' },
  { id: 'minimal-clean', label: 'Minimal Clean', note: 'Zero-border card with a hairline top accent strip and subtle hover elevation.' },
  { id: 'neon-glow', label: 'Neon Glow', note: 'Luminous ambient aura and glowing outline reacting to the active brand gradient.' },
  { id: 'skeuomorphic', label: 'Tactile Bevel', note: 'Pressed physical bevel with dual inner light and deep drop shadow.' },
  { id: 'bordered-pill', label: 'Bordered Pill', note: 'Substantial pill radius with accented outlines and distinct header contrasting.' },
  { id: 'morphic-inset', label: 'Morphic Inset', note: 'Soft debossed inner shadow with illuminated specular highlights.' },
  { id: 'holographic', label: 'Holographic', note: 'Multi-stop iridescent metallic border with deep ambient shadow.' },
  { id: 'bento-grid', label: 'Bento Grid', note: 'Asymmetric modular container with corner pulse indicator and clean lines.' },
  { id: 'retro-terminal', label: 'Retro Terminal', note: 'CRT phosphor monospace border with dashed outline and uppercase tags.' }
];

/**
 * Every token a preset must define in its base block, in the order the files print them.
 * [name without the --theme- prefix, group, what it is for]
 */
export const TOKENS = [
  ['name', 'About', 'Display name of the preset'],
  ['tier', 'About', 'Where the look sits between plain and showy'],
  ['about', 'About', 'One line on the look and what it suits (shown in Theme Studio and the guide)'],
  ['scheme', 'About', '`light` or `dark` — the colour scheme of this block (drives `color-scheme`, so form controls and scrollbars match)'],
  ['card-style', 'About', 'The card style the preset is designed with'],

  ['primary', 'Brand', 'Brand colour: primary buttons, chart strokes, the active marker'],
  ['primary-hover', 'Brand', 'Brand colour under the pointer'],
  ['primary-soft', 'Brand', 'Tinted background for tags and the selected menu item'],
  ['primary-soft-ink', 'Brand', 'Brand-coloured text: links, tags, the selected item. Readable on the soft tint, on cards and on the page'],
  ['primary-ink', 'Brand', 'Text on the brand colour and on the brand gradient'],
  ['accent', 'Brand', 'Second colour for gauges and highlights (never for text)'],
  ['focus', 'Brand', 'Keyboard focus ring'],

  ['bg', 'Surfaces and text', 'Page background'],
  ['surface', 'Surfaces and text', 'Card background (may be translucent)'],
  ['surface-solid', 'Surfaces and text', 'Card background without transparency, for layers that must hide what is behind them'],
  ['surface-2', 'Surfaces and text', 'Table headers, input wells, hover rows'],
  ['surface-3', 'Surfaces and text', 'Pressed and selected fills, gauge tracks'],
  ['border', 'Surfaces and text', 'Card and divider lines'],
  ['border-strong', 'Surfaces and text', 'Input and button outlines'],
  ['border-width', 'Surfaces and text', 'Thickness of card borders'],
  ['text', 'Surfaces and text', 'Main text'],
  ['text-muted', 'Surfaces and text', 'Labels and secondary text'],
  ['text-subtle', 'Surfaces and text', 'Hints and captions'],
  ['highlight', 'Surfaces and text', 'Inner light on glass and soft-3D cards'],

  ['success', 'Status', 'Positive status text'],
  ['success-bg', 'Status', 'Background behind positive status text'],
  ['warning', 'Status', 'Warning status text'],
  ['warning-bg', 'Status', 'Background behind warning status text'],
  ['danger', 'Status', 'Error status text'],
  ['danger-bg', 'Status', 'Background behind error status text'],
  ['info', 'Status', 'Neutral status text'],
  ['info-bg', 'Status', 'Background behind neutral status text'],

  ['grad-primary', 'Gradients and glow', 'Brand gradient: primary buttons, the brand tile, strips'],
  ['grad-surface', 'Gradients and glow', 'Sheen drawn over card backgrounds (`none` for flat looks)'],
  ['grad-bg', 'Gradients and glow', 'Ambient colour drawn over the page background (`none` for flat looks)'],
  ['grad-glow', 'Gradients and glow', 'Coloured shadow under primary buttons (`none` for flat looks)'],

  ['sidebar-bg', 'Sidebar', 'Sidebar base colour'],
  ['grad-sidebar', 'Sidebar', 'Gradient drawn over the sidebar base (`none` for flat looks)'],
  ['sidebar-text', 'Sidebar', 'Sidebar brand name and selected item'],
  ['sidebar-muted', 'Sidebar', 'Sidebar menu items and section headings'],
  ['sidebar-active-bg', 'Sidebar', 'Background of the selected sidebar item'],
  ['sidebar-active-text', 'Sidebar', 'Text of the selected sidebar item'],
  ['sidebar-border', 'Sidebar', 'Line between the sidebar and the page'],

  ['radius-sm', 'Shape and type', 'Radius of buttons, inputs and tags'],
  ['radius', 'Shape and type', 'Radius of cards'],
  ['radius-lg', 'Shape and type', 'Radius of large panels'],
  ['shadow-sm', 'Shape and type', 'Smallest shadow (headers, tags)'],
  ['shadow', 'Shape and type', 'Card shadow'],
  ['shadow-lg', 'Shape and type', 'Raised shadow (hovered cards, messages)'],
  ['backdrop-blur', 'Shape and type', 'Blur behind translucent surfaces (`none` or `blur(…)`)'],
  ['font', 'Shape and type', 'Text font stack (system fonts only — nothing is downloaded)'],
  ['font-num', 'Shape and type', 'Font stack for large numbers']
];
/** Tokens a preset may define in addition. */
export const OPTIONAL_TOKENS = ['accent-2'];
const TOKEN_NAMES = TOKENS.map(t => t[0]);
const KNOWN = new Set(TOKEN_NAMES.concat(OPTIONAL_TOKENS));
/** Tokens that describe the preset and never change with the mode. */
const META_ONLY = ['name', 'tier', 'about', 'card-style'];

// ------------------------------------------------------------------ colour math (WCAG 2.x relative luminance)

/** '#rgb', '#rrggbb', '#rrggbbaa', 'rgb(…)', 'rgba(…)', 'transparent', 'white', 'black' → { r, g, b, a } or null. */
export function parseColor(text) {
  const s = String(text == null ? '' : text).trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16), a: 1 };
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s);
  if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
  return null;
}

/** Draws `fg` over the opaque colour `bg`. */
export function composite(fg, bg) {
  const a = fg.a === undefined ? 1 : fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

export function luminance(c) {
  const lin = v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Contrast ratio of two opaque colours, 1 to 21. */
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function toHex(c) {
  const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + h(c.r) + h(c.g) + h(c.b);
}

/** Every colour written inside a gradient (or any CSS value), in order. */
export function colorsIn(value) {
  return (String(value).match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) || []).map(parseColor).filter(Boolean);
}

// ------------------------------------------------------------------ the token file

/**
 * Reads theme-tokens.css.
 * @returns {{ id, number, name, tier, scheme, cardStyle, modes: string[], light: object|null, dark: object|null }[]}
 *   `light` / `dark` hold the complete token set of that mode (name without prefix → value); a preset has one or both.
 */
export function parseThemeTokens(css) {
  const text = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@/.test(text.replace(/"[^"]*"/g, ''))) throw new Error(`${TOKENS_FILE}: at-rules are not supported here (keep it a flat list of preset blocks)`);
  const order = [];
  const raw = {}; // id → { base: {}, dark: {} | null }
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let m, consumed = 0;
  while ((m = blockRe.exec(text))) {
    consumed += m[0].length;
    const selectors = m[1].trim();
    const ids = Array.from(new Set(Array.from(selectors.matchAll(/data-theme-preset="([a-z0-9-]+)"/g)).map(x => x[1])));
    if (ids.length !== 1) throw new Error(`${TOKENS_FILE}: a block must name exactly one preset in [data-theme-preset="…"]: "${selectors.replace(/\s+/g, ' ')}"`);
    const id = ids[0];
    const dark = /\[data-theme="dark"\]/.test(selectors);
    const decl = {};
    for (const part of m[2].split(';')) {
      const line = part.trim();
      if (!line) continue;
      const i = line.indexOf(':');
      const name = i === -1 ? '' : line.slice(0, i).trim();
      if (!/^--theme-[a-z0-9-]+$/.test(name)) throw new Error(`${TOKENS_FILE}: preset "${id}": expected a --theme-* declaration, found "${line.slice(0, 60)}"`);
      const key = name.slice('--theme-'.length);
      if (key in decl) throw new Error(`${TOKENS_FILE}: preset "${id}"${dark ? ' (dark)' : ''}: --theme-${key} is declared twice`);
      decl[key] = line.slice(i + 1).trim().replace(/\s+/g, ' ');
    }
    if (!raw[id]) { raw[id] = { base: null, dark: null }; order.push(id); }
    const slot = dark ? 'dark' : 'base';
    if (raw[id][slot]) throw new Error(`${TOKENS_FILE}: preset "${id}" has two ${dark ? 'dark' : 'base'} blocks`);
    raw[id][slot] = decl;
  }
  if (text.replace(blockRe, '').trim()) throw new Error(`${TOKENS_FILE}: text outside a preset block: "${text.replace(blockRe, '').trim().slice(0, 60)}"`);
  const unquote = s => String(s || '').replace(/^"(.*)"$/, '$1');
  return order.map((id, i) => {
    const r = raw[id];
    if (!r.base) throw new Error(`${TOKENS_FILE}: preset "${id}" has a dark block but no base block`);
    const baseScheme = unquote(r.base.scheme);
    const merged = r.dark ? Object.assign({}, r.base, r.dark) : null;
    const t = {
      id, number: i + 1, name: unquote(r.base.name), tier: unquote(r.base.tier), about: unquote(r.base.about), scheme: baseScheme,
      cardStyle: unquote(r.base['card-style']),
      base: r.base, darkOverrides: r.dark,
      light: baseScheme === 'dark' ? null : r.base,
      dark: baseScheme === 'dark' ? r.base : merged
    };
    t.modes = ['light', 'dark'].filter(mode => t[mode]);
    return t;
  });
}

/** One measured pair. */
function pair(rows, rule, fgName, fg, bgName, bg, min) {
  if (!fg || !bg) { rows.push({ rule, fg: fgName, bg: bgName, ratio: 0, min, ok: false, problem: 'a colour could not be read' }); return; }
  const ratio = contrast(fg, bg);
  rows.push({ rule, fg: fgName, bg: bgName, ratio, min, ok: ratio >= min });
}

/**
 * Measures every text/background pair the page styles rely on, for one mode of one preset.
 * Translucent colours are drawn over what is behind them first. Gradients are checked stop by stop
 * (each stop drawn over the base colour), which is the worst case for a single layer.
 */
export function contrastReport(tokens) {
  const rows = [];
  const col = k => parseColor(tokens[k]);
  const bg = col('bg');
  if (!bg || bg.a < 1) return [{ rule: 'page', fg: '', bg: 'bg', ratio: 0, min: 0, ok: false, problem: '--theme-bg must be an opaque colour' }];
  const over = (c, base) => (c ? composite(c, base) : null);
  const surface = over(col('surface'), bg);
  const solid = col('surface-solid');
  const s2 = over(col('surface-2'), bg);
  const surfaces = [['bg', bg], ['surface', surface], ['surface-solid', solid], ['surface-2', s2]];
  // The card sheen is drawn over the card, so its stops are card backgrounds too.
  const sheen = surface ? colorsIn(tokens['grad-surface']).map((stop, i) => [`grad-surface stop ${i + 1}`, composite(stop, surface)]) : [];
  for (const [n, c] of surfaces.concat(sheen)) pair(rows, 'text', 'text', col('text'), n, c, 4.5);
  for (const [n, c] of surfaces.concat(sheen)) pair(rows, 'text', 'text-muted', col('text-muted'), n, c, 4.5);
  for (const [n, c] of surfaces.slice(0, 3).concat(sheen)) pair(rows, 'text', 'text-subtle', col('text-subtle'), n, c, 4.5);

  const ink = col('primary-ink');
  pair(rows, 'button', 'primary-ink', ink, 'primary', over(col('primary'), solid || bg), 4.5);
  colorsIn(tokens['grad-primary']).forEach((stop, i) => pair(rows, 'button', 'primary-ink', ink, `grad-primary stop ${i + 1}`, composite(stop, solid || bg), 4.5));

  const softInk = col('primary-soft-ink');
  if (surface) pair(rows, 'brand text', 'primary-soft-ink', softInk, 'primary-soft on surface', over(col('primary-soft'), surface), 4.5);
  for (const [n, c] of surfaces.slice(0, 3)) pair(rows, 'brand text', 'primary-soft-ink', softInk, n, c, 4.5);

  for (const s of ['success', 'warning', 'danger', 'info']) {
    if (surface) pair(rows, 'status', s, col(s), `${s}-bg on surface`, over(col(s + '-bg'), surface), 4.5);
  }

  const side = col('sidebar-bg');
  if (!side || side.a < 1) rows.push({ rule: 'sidebar', fg: '', bg: 'sidebar-bg', ratio: 0, min: 0, ok: false, problem: '--theme-sidebar-bg must be an opaque colour' });
  else {
    const sideLayers = [['sidebar-bg', side]].concat(colorsIn(tokens['grad-sidebar']).map((stop, i) => [`grad-sidebar stop ${i + 1}`, composite(stop, side)]));
    for (const [n, c] of sideLayers) {
      pair(rows, 'sidebar', 'sidebar-text', col('sidebar-text'), n, c, 4.5);
      pair(rows, 'sidebar', 'sidebar-muted', col('sidebar-muted'), n, c, 4.5);
      pair(rows, 'sidebar', 'sidebar-active-text', col('sidebar-active-text'), `sidebar-active-bg on ${n}`, over(col('sidebar-active-bg'), c), 4.5);
    }
  }

  // Non-text: the focus ring must stand out from what it surrounds (WCAG 1.4.11: 3:1).
  for (const [n, c] of surfaces.slice(0, 3)) pair(rows, 'focus ring', 'focus', col('focus'), n, c, 3);
  return rows;
}

/** Smallest measured text contrast of a mode (for the guide). */
export function minContrast(tokens) {
  const rows = contrastReport(tokens).filter(r => r.rule !== 'focus ring');
  return rows.reduce((min, r) => Math.min(min, r.ratio), Infinity);
}

/** Every problem in the parsed presets, as readable lines. An empty list means the token file is sound. */
export function validateThemes(themes) {
  const errors = [];
  const styleIds = CARD_STYLES.map(s => s.id);
  if (!themes.length) errors.push('no presets found');
  const seenNames = new Set();
  for (const t of themes) {
    const where = `preset "${t.id}"`;
    for (const k of TOKEN_NAMES) if (!(k in t.base) || t.base[k] === '') errors.push(`${where}: --theme-${k} is missing`);
    for (const k of Object.keys(t.base)) if (!KNOWN.has(k)) errors.push(`${where}: --theme-${k} is not a known token (add it to TOKENS in tools/lib/theme-options.mjs or remove it)`);
    if (!['light', 'dark'].includes(t.scheme)) errors.push(`${where}: --theme-scheme must be "light" or "dark" (found "${t.scheme}")`);
    if (!styleIds.includes(t.cardStyle)) errors.push(`${where}: --theme-card-style "${t.cardStyle}" is not one of ${styleIds.join(', ')}`);
    if (!t.name) errors.push(`${where}: --theme-name is empty`);
    if (seenNames.has(t.name)) errors.push(`${where}: the name "${t.name}" is used twice`);
    seenNames.add(t.name);
    if (t.darkOverrides) {
      if (t.scheme !== 'light') errors.push(`${where}: only a light preset can have a [data-theme="dark"] block`);
      for (const k of Object.keys(t.darkOverrides)) {
        if (!KNOWN.has(k)) errors.push(`${where} (dark): --theme-${k} is not a known token`);
        if (META_ONLY.includes(k)) errors.push(`${where} (dark): --theme-${k} belongs in the base block only`);
      }
      if (String(t.darkOverrides.scheme || '').replace(/"/g, '') !== 'dark') errors.push(`${where} (dark): the dark block must set --theme-scheme: dark`);
    }
    for (const mode of t.modes) {
      const tokens = t[mode];
      const bg = parseColor(tokens.bg);
      if (bg && bg.a === 1) {
        const l = luminance(bg);
        if (mode === 'light' && l < 0.4) errors.push(`${where} (light): --theme-bg ${tokens.bg} is too dark for a light scheme`);
        if (mode === 'dark' && l > 0.2) errors.push(`${where} (dark): --theme-bg ${tokens.bg} is too light for a dark scheme`);
      }
      for (const r of contrastReport(tokens)) {
        if (r.ok) continue;
        errors.push(r.problem
          ? `${where} (${mode}): ${r.problem}${r.fg ? ` (${r.fg} on ${r.bg})` : ''}`
          : `${where} (${mode}): --theme-${r.fg} on ${r.bg} is ${r.ratio.toFixed(2)}:1, needs ${r.min}:1 (${r.rule})`);
      }
    }
  }
  return errors;
}

/** Reads and validates the token file; throws with every problem at once. */
export function loadThemes(root) {
  const themes = parseThemeTokens(fs.readFileSync(path.join(root, TOKENS_FILE), 'utf8'));
  const errors = validateThemes(themes);
  if (errors.length) throw new Error(`${TOKENS_FILE}:\n  ` + errors.join('\n  '));
  return themes;
}

// ------------------------------------------------------------------ generated files

/** Marker lines in ThemeStudio.html (each on a line of its own, no indentation). */
export const TOKENS_START = '/* === GENERATED: theme tokens — do not edit; edit theme-tokens.css and run node tools/build-catalog.mjs === */';
export const TOKENS_END = '/* === /GENERATED: theme tokens === */';
export const DATA_START = '/* === GENERATED: theme data — do not edit; edit theme-tokens.css or this page and run node tools/build-catalog.mjs === */';
export const DATA_END = '/* === /GENERATED: theme data === */';
export const SHARED_START = '/* === SHARED: theme export — pure functions; tools/lib/theme-options.mjs runs this block in a VM === */';
export const SHARED_END = '/* === /SHARED: theme export === */';
const STUDIO_ONLY = /^[ \t]*<!-- STUDIO ONLY -->\r?\n[\s\S]*?^[ \t]*<!-- \/STUDIO ONLY -->\r?\n/gm;

export function starterFile(theme) {
  return `${THEME_DIR}/starter-${String(theme.number).padStart(2, '0')}-${theme.id}.html`;
}

/** The lines between two marker lines (markers excluded), and where they are. */
function markerBlock(text, start, end) {
  const lines = text.split(/\r?\n/);
  const i = lines.indexOf(start), j = lines.indexOf(end);
  if (i === -1 || j === -1 || j < i) throw new Error(`${STUDIO_FILE}: marker lines not found, or in the wrong order: "${start}" … "${end}"`);
  if (lines.indexOf(start, i + 1) !== -1 || lines.indexOf(end, j + 1) !== -1) throw new Error(`${STUDIO_FILE}: marker "${start}" appears twice`);
  return { lines, i, j, inner: lines.slice(i + 1, j).join('\n') };
}
function setMarkerBlock(text, start, end, inner) {
  const b = markerBlock(text, start, end);
  return b.lines.slice(0, b.i + 1).concat(inner === '' ? [] : inner.replace(/\r?\n$/, '').split(/\r?\n/), b.lines.slice(b.j)).join('\n');
}
function once(text, pattern, replacement, what) {
  const found = text.match(new RegExp(pattern.source, pattern.flags.replace('g', '') + 'g')) || [];
  if (found.length !== 1) throw new Error(`${STUDIO_FILE}: expected exactly one ${what}, found ${found.length}`);
  return text.replace(pattern, () => replacement);
}
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Runs the page's SHARED block (the export functions the browser uses) and returns its ThemeExport object,
 * so the starter files and the page's "Copy page" come from the same code.
 */
export async function loadThemeExport(studioSource) {
  const vm = await import('node:vm');
  const code = markerBlock(studioSource, SHARED_START, SHARED_END).inner;
  return vm.runInNewContext(code + '\n;ThemeExport;', {}, { filename: STUDIO_FILE + ' (shared block)' });
}

/**
 * The starter page as a text with placeholders (%%COMMENT%%, %%PRESET%%, %%MODES%%, %%TITLE%%, %%TOKENS%%,
 * %%CARD%%): ThemeStudio.html without its STUDIO ONLY regions. It does not depend on the generated blocks,
 * so building twice gives the same files.
 */
export function starterSkeleton(studioSource) {
  let s = studioSource.replace(STUDIO_ONLY, '');
  if (/<!-- \/?STUDIO ONLY -->/.test(s)) throw new Error(`${STUDIO_FILE}: a STUDIO ONLY region is not closed (each needs "<!-- STUDIO ONLY -->" and "<!-- /STUDIO ONLY -->" on lines of their own)`);
  if (s.includes('%%')) throw new Error(`${STUDIO_FILE}: the page must not contain "%%" outside the STUDIO ONLY regions (it marks the placeholders)`);
  s = once(s, /^<!DOCTYPE html>\r?\n<!--[\s\S]*?-->\r?\n/, '<!DOCTYPE html>\n%%COMMENT%%\n', 'comment right after <!DOCTYPE html>');
  s = once(s, /<html [^>]*>/, '<html lang="en" data-theme-preset="%%PRESET%%" data-theme-modes="%%MODES%%">', '<html …> tag');
  s = once(s, /<title>[^<]*<\/title>/, '<title>%%TITLE%%</title>', '<title>');
  s = once(s, new RegExp(escapeRe(TOKENS_START) + '\\r?\\n[\\s\\S]*?' + escapeRe(TOKENS_END) + '\\r?\\n'), '%%TOKENS%%', 'theme tokens block');
  s = once(s, /<body class="card-style-[a-z-]+">/, '<body class="card-style-%%CARD%%">', '<body class="card-style-…"> tag');
  for (const bad of ['<?', '<link', ' src=', 'http://', 'https://', 'THEME_DATA', 'ThemeExport']) {
    if (s.includes(bad)) throw new Error(`${STUDIO_FILE}: the starter part of the page must not contain "${bad}" (a starter is one self-contained file with no studio code)`);
  }
  return s;
}

/** What the page needs to know about the presets (also embedded in ThemeStudio.html). */
export function themeData(themes, skeleton) {
  return {
    tokens: TOKEN_NAMES,
    optionalTokens: OPTIONAL_TOKENS,
    cardStyles: CARD_STYLES.map(s => ({ id: s.id, label: s.label })),
    presets: themes.map(t => ({ id: t.id, number: t.number, name: t.name, tier: t.tier, about: t.about, scheme: t.scheme, cardStyle: t.cardStyle, modes: t.modes, base: t.base, dark: t.darkOverrides })),
    skeleton
  };
}

/** `var THEME_DATA = …;` as an inline-script-safe, diffable block (one preset per line). */
export function dataBlock(data) {
  // "<" is written as an escape so the text can never end the script element or start a comment in it.
  const j = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return [
    'var THEME_DATA = {',
    '  "tokens": ' + j(data.tokens) + ',',
    '  "optionalTokens": ' + j(data.optionalTokens) + ',',
    '  "cardStyles": ' + j(data.cardStyles) + ',',
    '  "presets": [',
    data.presets.map(p => '    ' + j(p)).join(',\n'),
    '  ],',
    '  "skeleton": ' + j(data.skeleton),
    '};'
  ].join('\n');
}

const modesLabel = t => (t.modes.length > 1 ? 'Light and dark' : (t.modes[0] === 'dark' ? 'Dark only' : 'Light only'));

/** reference/ui-ux-templates-guide.md */
export function renderGuide(themes) {
  const dir = '../' + THEME_DIR;
  const code = s => '`' + s + '`';
  const ratio = t => t.modes.map(m => `${m} ${minContrast(t[m]).toFixed(2)}:1`).join(' · ');
  const styleLabel = id => (CARD_STYLES.find(s => s.id === id) || { label: id }).label;
  const lines = [];
  lines.push('# UI themes and starter pages');
  lines.push('');
  lines.push(`> Generated by \`node tools/build-catalog.mjs\` from [\`theme-tokens.css\`](${dir}/theme-tokens.css). Do not edit this file: change the tokens (colours and shapes) or \`tools/lib/theme-options.mjs\` (this text), then rebuild.`);
  lines.push('');
  lines.push(`${themes.length} ready-made looks for pages you write yourself in Apps Script, from plain to showy, with ${CARD_STYLES.length} card styles. Each look is a set of CSS custom properties (\`--theme-*\`) and comes as a self-contained starter page. [Theme Studio](${dir}/ThemeStudio.html) shows them all, lets you adjust one and copies the result.`);
  lines.push('');
  lines.push('These themes are for single pages you paste into a project (a web app page, a dialog, a sharable template\'s `Index.html`). The kit\'s generated app pages use the kit\'s own design system instead (`templates/frontend/UiKit.html`, coloured by **Settings → Branding**); the two are separate.');
  lines.push('');
  lines.push('## Where things are');
  lines.push('');
  lines.push('| File | What it is |');
  lines.push('|---|---|');
  lines.push(`| [\`theme-tokens.css\`](${dir}/theme-tokens.css) | The source of truth: every theme's tokens, light and dark |`);
  lines.push(`| [\`ThemeStudio.html\`](${dir}/ThemeStudio.html) | Open it in a browser: switch theme and card style, change colours, corners, borders and font, see the contrast measured, copy the theme CSS or a whole page. The part of it outside the \`STUDIO ONLY\` regions is the starter page |`);
  lines.push(`| \`starter-NN-<preset>.html\` | One starter per theme, generated: the page with that theme's tokens inline. Nothing else to copy |`);
  lines.push(`| [\`README.md\`](${dir}/README.md) | How to use the folder |`);
  lines.push('');
  lines.push(`## The ${themes.length} themes`);
  lines.push('');
  lines.push('| # | Theme | Preset id | Tier | Modes | Card style | Brand colour | Page | Corners | Lowest text contrast |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const t of themes) {
    const first = t[t.modes[0]];
    lines.push(`| ${t.number} | [${t.name}](${dir}/${path.basename(starterFile(t))}) | ${code(t.id)} | ${t.tier} | ${modesLabel(t)} | ${styleLabel(t.cardStyle)} | ${code(first.primary)} | ${code(first.bg)} | ${first.radius} | ${ratio(t)} |`);
  }
  lines.push('');
  lines.push('"Lowest text contrast" is the smallest ratio measured among all the text pairs listed under [What is checked](#what-is-checked-and-what-is-not); 4.5:1 is the minimum the build accepts.');
  lines.push('');
  for (const t of themes) {
    lines.push(`- **${t.number}. ${t.name}** — ${t.about}`);
  }
  lines.push('');
  lines.push('## Card styles');
  lines.push('');
  lines.push('A card style is one class on `<body>`. Every style reads the corner radius and border width from the theme, so any style works with any theme.');
  lines.push('');
  lines.push('| Class | Name | Look |');
  lines.push('|---|---|---|');
  for (const s of CARD_STYLES) lines.push(`| ${code('card-style-' + s.id)} | ${s.label} | ${s.note} |`);
  lines.push('');
  lines.push('## Use a starter in Apps Script');
  lines.push('');
  lines.push('1. Pick a theme in Theme Studio, or open a `starter-NN-…html` file directly.');
  lines.push('2. Add the starter to your project as an HTML file (for example `Index.html`) and serve it: `HtmlService.createHtmlOutputFromFile(\'Index\')` from `doGet`, or `SpreadsheetApp.getUi().showModalDialog(…)` for a dialog.');
  lines.push('3. Replace the sample brand, menu, numbers and rows. Load your data with `google.script.run` and write it with `textContent` (the kit\'s rules: [gas-html-service](../skills/gas-html-service/SKILL.md)).');
  lines.push('4. Keep it one file. Google\'s documented way to split a page is to include other project files on the server, not to link them from the page — see the kit\'s [HtmlService skill](../skills/gas-html-service/SKILL.md). That is why each starter carries its theme inline.');
  lines.push('');
  lines.push('On the page:');
  lines.push('');
  lines.push('- **Theme:** `<html data-theme-preset="<preset id>" data-theme-modes="light dark">` plus that theme\'s block in the first `<style>`. `data-theme-modes` lists the modes the theme has; the "Dark mode" button hides itself when there is only one.');
  lines.push('- **Dark mode:** `data-theme="dark"` on `<html>`. The starter\'s script sets it from the person\'s last choice, otherwise from the device setting.');
  lines.push('- **Card style:** `<body class="card-style-<id>">`.');
  lines.push('');
  lines.push('## Change a theme');
  lines.push('');
  lines.push('- **For one app:** open Theme Studio, choose **Customise**, then **Copy theme CSS** (the theme block) or **Copy page** (a whole starter with your changes). The text is also shown in a box, because a page inside another page may not be allowed to use the clipboard.');
  lines.push('- **Picking a brand colour** also sets the button text (black or white, whichever is more readable), the gradient, the tint and the brand-coloured text, so buttons and links stay readable. The **Readability** list measures what you changed.');
  lines.push('- **For the kit:** edit `theme-tokens.css` and run `node tools/build-catalog.mjs`. The build refuses a theme with a missing token or a text pair under 4.5:1 and names the pair.');
  lines.push('');
  lines.push('## What is checked, and what is not');
  lines.push('');
  lines.push('Checked by the build for every theme and mode (translucent colours are measured as drawn over what is behind them; gradients stop by stop):');
  lines.push('');
  lines.push('- text, labels and hints on the page, on cards and on table headers: at least 4.5:1;');
  lines.push('- button text on the brand colour and on every stop of the brand gradient: 4.5:1;');
  lines.push('- brand-coloured text on its tint, on cards and on the page: 4.5:1;');
  lines.push('- status text (success, warning, danger, info) on its background: 4.5:1;');
  lines.push('- sidebar text on the sidebar colour and on every stop of its gradient: 4.5:1;');
  lines.push('- the focus ring against the page and cards: 3:1.');
  lines.push('');
  lines.push('Checked by the tests (`tests/theme-options.test.mjs`, headless Chrome): every theme and card style in Theme Studio, every control, both exports, and every starter at 1366 px and 390 px without script errors or sideways scrolling.');
  lines.push('');
  lines.push('Not checked:');
  lines.push('');
  lines.push('- **On Google.** The pages are plain HTML, CSS and JavaScript with no outside requests, and were opened from disk in Chrome only. Unverified: how they look inside the HtmlService frame and in dialogs on a real account.');
  lines.push('- **Other browsers.** Glass cards need `backdrop-filter`; glass, hairline-accent and soft-3D cards use `color-mix()`. Each has a plain fallback declared first, but only Chrome was run.');
  lines.push('- **Fonts.** Nothing is downloaded. `Inter` and `Playfair Display` are named first in three font stacks and apply only where they are installed; otherwise the device\'s system font or Georgia is used.');
  lines.push('- **Contrast of your own colours.** Theme Studio measures five pairs after a change; it does not re-run the full list above.');
  lines.push('- **Charts.** The starters draw four small decorative graphics. For real charts use the kit\'s chart helpers, which have a validated palette and a table view.');
  lines.push('');
  lines.push('## Tokens');
  lines.push('');
  lines.push('Every theme defines all of these (a dark block repeats only what changes). Names are written with the `--theme-` prefix in CSS.');
  lines.push('');
  let group = '';
  for (const [name, g, what] of TOKENS) {
    if (g !== group) {
      if (group) lines.push('');
      lines.push(`### ${g}`);
      lines.push('');
      lines.push('| Token | Used for |');
      lines.push('|---|---|');
      group = g;
    }
    lines.push(`| ${code('--theme-' + name)} | ${what} |`);
  }
  lines.push('');
  lines.push(`Optional: ${OPTIONAL_TOKENS.map(n => code('--theme-' + n)).join(', ')} (a third colour some themes define; the starter page does not use it).`);
  lines.push('');
  return lines.join('\n');
}

/**
 * Everything `build-catalog` writes for the theme options.
 * @param {{ root: string, read: (file: string) => string, err: (message: string) => void }} io
 * @returns {Promise<{ outputs: Record<string, string>, themes: object[] }>} outputs: kit path → content
 */
export async function themeOutputs({ root, read, err }) {
  const themes = parseThemeTokens(read(TOKENS_FILE));
  const problems = validateThemes(themes);
  problems.forEach(p => err(`${TOKENS_FILE}: ${p}`));
  if (problems.length) return { outputs: {}, themes };

  const studio = read(STUDIO_FILE);
  const ThemeExport = await loadThemeExport(studio);
  const data = themeData(themes, starterSkeleton(studio));
  const outputs = {};
  const tokensCss = data.presets.map(p => ThemeExport.presetCss(data, p, null)).join('\n');
  outputs[STUDIO_FILE] = setMarkerBlock(setMarkerBlock(studio, TOKENS_START, TOKENS_END, tokensCss), DATA_START, DATA_END, dataBlock(data));
  for (const t of themes) {
    const html = ThemeExport.page(data, data.presets[t.number - 1], null);
    if (html.includes('%%')) err(`${starterFile(t)}: a placeholder was not filled`);
    outputs[starterFile(t)] = html;
  }
  outputs[GUIDE_FILE] = renderGuide(themes);

  // A renamed or removed theme must not leave its old starter behind.
  const dir = path.join(root, THEME_DIR);
  for (const f of fs.readdirSync(dir)) {
    if (/^starter-.*\.html$/.test(f) && !outputs[`${THEME_DIR}/${f}`]) err(`${THEME_DIR}/${f}: no theme generates this starter any more — delete the file`);
  }
  return { outputs, themes };
}
