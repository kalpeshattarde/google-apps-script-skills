# UI Theme Options and Starters

Ready-made, accessible, mobile-responsive UI themes and standalone starter pages for Google Apps Script applications, ranging from **Minimal Corporate** to **Executive Aurora**, **Champagne Gold**, **Imperial Velvet**, and **Turbo Carbon**.

The source of truth is [`theme-tokens.css`](theme-tokens.css). The starter pages (`starter-01` through `starter-16`), the generated blocks in [`ThemeStudio.html`](ThemeStudio.html), and the reference manual [`reference/ui-ux-templates-guide.md`](../../../reference/ui-ux-templates-guide.md) are generated and contrast-checked by `node tools/build-catalog.mjs`.

## The 16 Themes

| # | Theme | Preset ID | Tier | Modes | Card Style | Best Suited For |
|---|---|---|---|---|---|---|
| 1 | **Minimal Corporate** | `normal-corporate` | Normal | Light & Dark | Flat | Internal admin tools, enterprise databases, data entry |
| 2 | **Modern SaaS** | `modern-saas` | Elevated | Light & Dark | Elevated | B2B SaaS, developer tooling, project boards |
| 3 | **Emerald Botanical** | `emerald-botanical` | Elevated | Light & Dark | Flat | Healthcare, clinics, wellness, environmental tools |
| 4 | **Sunset Agency** | `sunset-agency` | Elevated | Light & Dark | Gradient border | Creative studios, content planners, marketing suites |
| 5 | **Aurora Executive** | `aurora-executive` | Premium | Light & Dark | Glass | Executive dashboards, sales pipelines, billing hubs |
| 6 | **Obsidian Glass** | `obsidian-glass` | Ultra-Premium | Dark only | Glass | AI copilots, night-time monitoring, high-tech fintech |
| 7 | **Champagne Gold** | `champagne-gold` | Ultra-Premium | Dark only | Hairline accent | Wealth management, luxury concierge, high-ticket consulting |
| 8 | **Neo-Brutalist Pop** | `neo-brutalist` | Modern | Light only | Hard shadow | Creator economy tools, community boards, punchy interfaces |
| 9 | **Cyber HUD** | `cyber-hud` | Modern | Dark only | Cut corners | DevOps consoles, system logs, terminal interfaces |
| 10 | **Claymorphic Soft 3D** | `claymorphic` | Modern | Light only | Soft 3D | Educational apps, consumer-facing portals, friendly forms |
| 11 | **Imperial Velvet & Gold** | `imperial-velvet` | Ultra-Premium | Dark only | Gold hairline | Royal heritage, private member clubs, ultra-luxury retail |
| 12 | **High-Court Executive** | `court-executive` | Premium | Light & Dark | Elevated | Legal chambers, corporate law, institutional audit, governance |
| 13 | **Royal Saffron & Emerald** | `royal-saffron` | Elevated | Light & Dark | Gradient border | Festival commerce, bespoke hospitality, artisan brands |
| 14 | **Studio Violet & Gold** | `studio-aperture` | Elevated | Light & Dark | Elevated | Sound design, film production, creative media agencies |
| 15 | **Rose Quartz & Wellness** | `rose-wellness` | Premium | Light & Dark | Glass | Spa, wellness retreat, cosmetics, holistic lifestyle |
| 16 | **Turbo Carbon & Crimson** | `turbo-carbon` | Modern | Dark only | Cyber border | Performance telemetry, motorsports, automotive logistics |

## Included Files

- `theme-tokens.css`: The source of truth for all 16 presets, defining CSS custom properties (`--theme-*`) with WCAG AA verified contrast ratios (minimum 4.5:1 text, 3:1 focus ring).
- `ThemeStudio.html`: Interactive testing playground and theme visualizer with live color pickers, border/radius sliders, shadow depth slider, density switcher, contrast checker, and one-click CSS/page export.
- `starter-01-normal-corporate.html` through `starter-16-turbo-carbon.html`: 16 self-contained, single-file starters. Each includes its theme tokens inline, runs cleanly at both 1366 px and 390 px, and has zero external CDN dependencies.

## How to Use in Google Apps Script

1. **Pick a theme:** Open [`ThemeStudio.html`](ThemeStudio.html) in your browser to inspect presets, test card styles, and adjust colors, or select a starter file directly.
2. **Deploy as an HTML Service page:** Paste the starter HTML into your Apps Script project (e.g. `Index.html`).
3. **Serve from `doGet`:**
   ```javascript
   function doGet() {
     return HtmlService.createHtmlOutputFromFile('Index')
       .setTitle('My Apps Script App')
       .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
       .addMetaTag('viewport', 'width=device-width, initial-scale=1');
   }
   ```
4. **Load data securely:** Replace the sample rows with real data loaded via `google.script.run` and rendered safely using `textContent` (see [`skills/gas-html-service/SKILL.md`](../../../skills/gas-html-service/SKILL.md)).

## Theme & Card Style Attributes

- **Preset:** Set `data-theme-preset="<preset-id>"` and `data-theme-modes="light dark"` on `<html>`.
- **Dark Mode:** Set `data-theme="dark"` on `<html>`. The starter automatically respects system preferences and persists the user's choice.
- **Card Style:** Set `class="card-style-<style>"` on `<body>` (options: `flat`, `elevated`, `glass`, `gradient-border`, `cyber`, `gold`, `brutalist`, `clay`, `minimal-clean`, `neon-glow`, `skeuomorphic`, `bordered-pill`).
