# Responsive Multi-Viewport Matrix & UI Guide

This guide establishes the responsive design standards and verification requirements for Google Apps Script HTML Service web apps.

---

## 1. Target Viewport Matrix

All production pages and mockups must render without horizontal overflow, text clipping, or broken layouts across these six viewports:

| Device Category | Target Viewport (W × H) | Layout Expectations | Key Verification Focus |
|---|---|---|---|
| **Compact Mobile** | `320 × 700` | Single-column stack, burger navigation, horizontal scroll on tables | No horizontal page overflow (`scrollWidth === clientWidth`) |
| **Standard Mobile** | `390 × 844` | Single-column stack, touch targets of at least 24 × 24 CSS px with space between them (WCAG 2.2 SC 2.5.8, AA; kit buttons are 36 px, inputs 38 px), full-width modals | Form usability, finger-tap targets, modal fit |
| **Large Mobile** | `430 × 932` | 1–2 column adaptive grid, cards stack cleanly, action bar visible | Filter bars wrap without overlap |
| **Tablet Portrait** | `768 × 1024` | 2-column dashboard grids, side navigation collapses or docks | Grid column auto-fit, readable chart legends |
| **Standard Laptop** | `1366 × 768` | Fixed sidebar navigation (240px), 3–4 column KPI cards, full tables | Baseline kit view, density, table column spacing |
| **Desktop Monitor** | `1920 × 1080` | Centered or max-width capped content (`.container`, `max-width: 1200px`), expanded charts | No excessive stretching of forms or dialogs |

---

## 2. CSS Design System Conventions

Use the classes and tokens in `mockups/shared/ui.css` (copied into `templates/frontend/UiKit.html`); don't add a second set:

| Need | Kit class | Behaviour |
|---|---|---|
| Page width cap | `.container` | `max-width: 1200px`, centred |
| Vertical rhythm | `.stack`, `.stack-sm` | flex column with `var(--gap)` / 8 px gaps |
| Toolbars, button rows | `.row`, `.row-between` | flex, wraps on narrow screens |
| Card grids | `.grid` + `.grid-2` / `.grid-3` / `.grid-4` | 4 → 2 columns at ≤ 1100 px, 3 → 1 at ≤ 860 px, 2/4 → 1 at ≤ 640 px |
| Main + side panel | `.split` | 2 : 1, one column at ≤ 1100 px |
| KPI tiles | `.card.kpi` with `.kpi-label`, `.kpi-value`, `.kpi-foot` | value shrinks at ≤ 640 px |
| Wide tables | `.table-wrap` around `.table` | scrolls sideways inside its own box |
| Tables on phones | `.table.table-stack` + `data-label` on each `<td>` | at ≤ 640 px every row becomes a labelled card |
| Forms | `.form-grid` (+ `.span-2`) | one column at ≤ 640 px |

The app shell's sidebar becomes an off-canvas menu at ≤ 860 px (`.app-sidebar`, opened by the header's menu button). Buttons are 36 px and inputs 38 px tall.

---

## 3. HTML Service Viewport Configuration

Apps Script ignores `<meta name="viewport">` in your HTML file; `templates/backend/WebApp.gs` adds it to every page:

```javascript
return t.evaluate().setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
```

When you render a template yourself for a test or screenshot, add the same tag: without it, a phone-sized browser lays the page out 980 px wide and a "390 px" check proves nothing.

---

## 4. Verification Commands

Verify any page visually with the headless browser screenshot tool:

```bash
# Mobile compact
node tools/screenshot.mjs dist/standalone/mockups/dashboards/dashboard-kpi.html screenshot-320.png 320 700 light

# Standard mobile (dark mode)
node tools/screenshot.mjs dist/standalone/mockups/dashboards/dashboard-kpi.html screenshot-390.png 390 844 dark

# Tablet portrait
node tools/screenshot.mjs dist/standalone/mockups/dashboards/dashboard-kpi.html screenshot-768.png 768 1024 light

# Desktop full
node tools/screenshot.mjs dist/standalone/mockups/dashboards/dashboard-kpi.html screenshot-1920.png 1920 1080 light
```

