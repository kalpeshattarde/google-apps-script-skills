// tests/theme-options.test.mjs: Verification for UI theme options, tokens, Theme Studio, and starters
// Run: node --test tests/theme-options.test.mjs

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  THEME_DIR, TOKENS_FILE, STUDIO_FILE, GUIDE_FILE, CARD_STYLES, TOKENS,
  parseThemeTokens, validateThemes, contrastReport, minContrast,
  starterSkeleton, loadThemeExport, themeData, themeOutputs, starterFile
} from '../tools/lib/theme-options.mjs';
import { findBrowser, launch, fileUrl } from './lib/cdp.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const HAS_BROWSER = Boolean(findBrowser());

// ------------------------------------------------------------------ Unit: Tokens & Validator

test('theme-tokens.css defines exactly 16 sound presets with complete token sets', () => {
  const css = fs.readFileSync(path.join(ROOT, TOKENS_FILE), 'utf8');
  const themes = parseThemeTokens(css);

  assert.equal(themes.length, 16, 'must define 16 presets');
  for (let i = 0; i < themes.length; i++) {
    assert.equal(themes[i].number, i + 1, `preset ${themes[i].id} has correct 1-based number`);
    assert.ok(themes[i].name, `preset ${themes[i].id} has a name`);
    assert.ok(themes[i].about, `preset ${themes[i].id} has description`);
    assert.ok(['light', 'dark'].includes(themes[i].scheme), `preset ${themes[i].id} scheme is valid`);
    assert.ok(CARD_STYLES.some(s => s.id === themes[i].cardStyle), `card style ${themes[i].cardStyle} is recognized`);
  }

  const errors = validateThemes(themes);
  assert.deepEqual(errors, [], 'no validation or contrast errors in tokens');
});

test('validateThemes catches missing tokens, invalid schemes, and contrast violations', () => {
  const css = fs.readFileSync(path.join(ROOT, TOKENS_FILE), 'utf8');
  const themes = parseThemeTokens(css);

  // Missing token
  const mutant1 = JSON.parse(JSON.stringify(themes));
  delete mutant1[0].base.primary;
  const errs1 = validateThemes(mutant1);
  assert.ok(errs1.some(e => e.includes('--theme-primary is missing')), 'flags missing token');

  // Bad scheme
  const mutant2 = JSON.parse(JSON.stringify(themes));
  mutant2[0].scheme = 'neon';
  mutant2[0].base.scheme = 'neon';
  const errs2 = validateThemes(mutant2);
  assert.ok(errs2.some(e => e.includes('--theme-scheme must be "light" or "dark"')), 'flags invalid scheme');

  // Contrast violation: white text on white card
  const mutant3 = JSON.parse(JSON.stringify(themes));
  mutant3[0].base.text = '#ffffff';
  mutant3[0].base.surface = '#ffffff';
  mutant3[0].base['surface-solid'] = '#ffffff';
  if (mutant3[0].light) {
    mutant3[0].light.text = '#ffffff';
    mutant3[0].light.surface = '#ffffff';
    mutant3[0].light['surface-solid'] = '#ffffff';
  }
  const errs3 = validateThemes(mutant3);
  assert.ok(errs3.some(e => e.includes('needs 4.5:1') && e.includes('text on surface')), 'flags contrast failure');
});

test('Theme Studio skeleton extracts cleanly and ThemeExport functions execute in VM', async () => {
  const studio = fs.readFileSync(path.join(ROOT, STUDIO_FILE), 'utf8');
  const skeleton = starterSkeleton(studio);

  assert.ok(!skeleton.includes('STUDIO ONLY'), 'skeleton has no STUDIO ONLY markers');
  assert.ok(!skeleton.includes('ThemeExport'), 'skeleton has no studio JS');
  assert.ok(!skeleton.includes('THEME_DATA'), 'skeleton has no studio data');
  assert.ok(skeleton.includes('%%PRESET%%'), 'skeleton has preset placeholder');
  assert.ok(skeleton.includes('%%TOKENS%%'), 'skeleton has tokens placeholder');
  assert.ok(skeleton.includes('%%CARD%%'), 'skeleton has card style placeholder');

  const ThemeExport = await loadThemeExport(studio);
  assert.equal(typeof ThemeExport.page, 'function');
  assert.equal(typeof ThemeExport.themeCss, 'function');
  assert.equal(typeof ThemeExport.deriveBrand, 'function');

  // Brand derivation keeps contrast >= 4.5
  const themes = parseThemeTokens(fs.readFileSync(path.join(ROOT, TOKENS_FILE), 'utf8'));
  const derived = ThemeExport.deriveBrand('#ff0055', themes[0].light || themes[0].base);
  assert.ok(derived.primary, 'derives primary');
  assert.ok(derived['primary-ink'], 'derives primary-ink');
  assert.ok(['#ffffff', '#000000'].includes(derived['primary-ink']), 'primary-ink is pure white or black');
});

test('themeOutputs generates all 16 starters, ThemeStudio, and guide with zero freshness drift', async () => {
  const errs = [];
  const { outputs, themes } = await themeOutputs({
    root: ROOT,
    read: p => fs.readFileSync(path.join(ROOT, p), 'utf8'),
    err: msg => errs.push(msg)
  });

  assert.deepEqual(errs, [], 'zero errors from themeOutputs');
  assert.equal(themes.length, 16);
  assert.equal(Object.keys(outputs).length, 18, '16 starters + ThemeStudio + guide');

  for (const [file, content] of Object.entries(outputs)) {
    const onDisk = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(onDisk, content, `${file} on disk matches generated output exactly`);
  }
});

// ------------------------------------------------------------------ Browser: Headless Chrome

let browser;

before(async () => {
  if (HAS_BROWSER) browser = await launch();
});

after(async () => {
  if (browser) await browser.close();
});

test('ThemeStudio runs without errors, switches presets, card styles, and exports', { skip: !HAS_BROWSER }, async () => {
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    const url = fileUrl(path.join(ROOT, STUDIO_FILE));
    await p.goto(url);

    assert.deepEqual(p.errors, [], 'ThemeStudio loaded with zero errors');

    // Switch presets
    for (let i = 1; i <= 16; i++) {
      const clicked = await p.eval(`(function () {
        var btn = document.querySelector('#presetButtons button:nth-child(${i})');
        if (!btn) return false;
        btn.click();
        return btn.getAttribute('data-preset');
      })()`);
      assert.ok(clicked, `preset ${i} button clicked`);
      const activePreset = await p.eval(`document.documentElement.getAttribute('data-theme-preset')`);
      assert.equal(activePreset, clicked, `preset ${i} became active on <html>`);
    }

    // Switch card styles
    for (const style of CARD_STYLES) {
      await p.eval(`(function () {
        var btn = document.querySelector('button[data-card-style="${style.id}"]');
        if (btn) btn.click();
      })()`);
      const bodyClass = await p.eval(`document.body.className`);
      assert.ok(bodyClass.includes(`card-style-${style.id}`), `card style ${style.id} applied to body`);
    }

    // Open customizer and adjust a color
    await p.eval(`document.getElementById('customizeToggle').click()`);
    const customizerVisible = await p.eval(`!document.getElementById('customizer').hidden`);
    assert.equal(customizerVisible, true, 'customizer drawer opened');

    await p.eval(`(function () {
      var pick = document.getElementById('pickPrimary');
      pick.value = '#0ea5e9';
      pick.dispatchEvent(new Event('input'));
    })()`);
    const rootPrimary = await p.eval(`document.documentElement.style.getPropertyValue('--theme-primary')`);
    assert.equal(rootPrimary, '#0ea5e9', 'custom primary color updated live on :root');

    // Export CSS and Page
    await p.eval(`document.getElementById('copyCss').click()`);
    const cssText = await p.eval(`document.getElementById('exportText').value`);
    assert.ok(cssText.includes('--theme-primary: #0ea5e9;'), 'exported CSS includes customized token');

    await p.eval(`document.getElementById('copyPage').click()`);
    const pageText = await p.eval(`document.getElementById('exportText').value`);
    assert.ok(pageText.includes('<!DOCTYPE html>'), 'exported page starts with doctype');
    assert.ok(pageText.includes('--theme-primary: #0ea5e9;'), 'exported page includes customized tokens');

    // Reset theme
    await p.eval(`document.getElementById('resetTheme').click()`);
    const resetPrimary = await p.eval(`document.documentElement.style.getPropertyValue('--theme-primary')`);
    assert.equal(resetPrimary, '', 'custom overrides cleared on reset');

    // Check at 390px phone viewport
    await p.viewport(390, 800);
    await p.wait(100);
    assert.deepEqual(p.errors, [], 'ThemeStudio has zero errors at 390px');
  } finally {
    await p.close();
  }
});

test('all 16 starter pages render cleanly without errors or horizontal overflow at 1366px and 390px', { skip: !HAS_BROWSER }, async () => {
  const css = fs.readFileSync(path.join(ROOT, TOKENS_FILE), 'utf8');
  const themes = parseThemeTokens(css);

  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    for (const theme of themes) {
      const relPath = starterFile(theme);
      const url = fileUrl(path.join(ROOT, relPath));

      // Test at 1366px desktop
      await p.viewport(1366, 900);
      await p.goto(url);
      assert.deepEqual(p.errors, [], `${relPath} at 1366px has zero errors`);

      const preset = await p.eval(`document.documentElement.getAttribute('data-theme-preset')`);
      assert.equal(preset, theme.id, `${relPath} has correct preset attribute`);

      const bodyClass = await p.eval(`document.body.className`);
      assert.ok(bodyClass.includes(`card-style-${theme.cardStyle}`), `${relPath} has correct card style class`);

      // Test at 390px mobile
      await p.viewport(390, 800);
      await p.wait(100);
      assert.deepEqual(p.errors, [], `${relPath} at 390px has zero errors`);

      const overflow = await p.eval(`document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1`);
      assert.ok(overflow, `${relPath} fits 390px without horizontal scroll`);
    }
  } finally {
    await p.close();
  }
});

test('every theme preset satisfies WCAG AA contrast (>= 4.5:1 text) on the production branding path in light and dark mode', { skip: !HAS_BROWSER }, async () => {
  const p = await browser.newPage({ width: 1366, height: 900 });
  const presets = ['', 'normal-corporate', 'modern-saas', 'emerald-botanical', 'sunset-agency', 'aurora-executive', 'obsidian-glass', 'champagne-gold', 'neo-brutalist', 'cyber-hud', 'claymorphic', 'imperial-velvet', 'court-executive', 'royal-saffron', 'studio-aperture', 'rose-wellness', 'turbo-carbon'];

  try {
    const url = fileUrl(path.join(ROOT, 'mockups/admin/settings-configuration.html'));
    await p.goto(url);

    for (const preset of presets) {
      for (const mode of ['light', 'dark']) {
        await p.setTheme(mode);
        await p.eval(`(function () {
          UI.theme.set(${JSON.stringify(mode)});
          UI.brand.apply({ themePreset: ${JSON.stringify(preset)}, color: '#0f766e' });
        })()`);
        await p.wait(50);

        const ratios = await p.eval(`(function () {
          function parseRgb(str) {
            const m = /^rgba?\\(\\s*([\\d.]+)\\s*,\\s*([\\d.]+)\\s*,\\s*([\\d.]+)/.exec(str);
            return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
          }
          function lum(rgb) {
            const a = rgb.map(function (v) {
              v /= 255;
              return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
            });
            return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
          }
          function contrast(c1, c2) {
            const l1 = lum(parseRgb(c1)), l2 = lum(parseRgb(c2));
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          }

          const cs = getComputedStyle(document.body);
          const text = cs.color;
          const bg = cs.backgroundColor;

          const card = document.querySelector('.card');
          const cardCs = card ? getComputedStyle(card) : cs;
          const cardText = cardCs.color;
          const cardBg = cardCs.backgroundColor;

          const btn = document.querySelector('.btn-primary') || document.querySelector('button');
          const btnCs = btn ? getComputedStyle(btn) : cs;
          const btnText = btnCs.color;
          const btnBg = btnCs.backgroundColor;

          return {
            textVsBg: contrast(text, bg),
            cardVsBg: contrast(cardText, cardBg),
            btnVsBg: contrast(btnText, btnBg)
          };
        })()`);

        assert.ok(ratios.textVsBg >= 4.5, `preset "${preset || 'default'}" (${mode}) text vs bg contrast: ${ratios.textVsBg.toFixed(2)} >= 4.5`);
        assert.ok(ratios.cardVsBg >= 4.5, `preset "${preset || 'default'}" (${mode}) card text vs bg contrast: ${ratios.cardVsBg.toFixed(2)} >= 4.5`);
        assert.ok(ratios.btnVsBg >= 4.5, `preset "${preset || 'default'}" (${mode}) primary button contrast: ${ratios.btnVsBg.toFixed(2)} >= 4.5`);
      }
    }
  } finally {
    await p.close();
  }
});
