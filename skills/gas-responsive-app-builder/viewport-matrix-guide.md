# Responsive Multi-Viewport Matrix & UI Guide

This guide establishes the responsive design standards and verification requirements for Google Apps Script HTML Service web apps.

---

## 1. Target Viewport Matrix

All production pages and mockups must render without horizontal overflow, text clipping, or broken layouts across these six viewports:

| Device Category | Target Viewport (W × H) | Layout Expectations | Key Verification Focus |
|---|---|---|---|
| **Compact Mobile** | `320 × 700` | Single-column stack, burger navigation, horizontal scroll on tables | No horizontal page overflow (`scrollWidth === clientWidth`) |
| **Standard Mobile** | `390 × 844` | Single-column stack, touch-friendly inputs (≥ 44px), full-width modals | Form usability, finger-tap targets, modal fit |
| **Large Mobile** | `430 × 932` | 1–2 column adaptive grid, cards stack cleanly, action bar visible | Filter bars wrap without overlap |
| **Tablet Portrait** | `768 × 1024` | 2-column dashboard grids, side navigation collapses or docks | Grid column auto-fit, readable chart legends |
| **Standard Laptop** | `1366 × 768` | Fixed sidebar navigation (240px), 3–4 column KPI cards, full tables | Baseline kit view, density, table column spacing |
| **Desktop Monitor** | `1920 × 1080` | Centered or max-width capped content (`max-width: 1400px`), expanded charts | No excessive stretching of forms or dialogs |

---

## 2. CSS Design System Conventions

All styling relies on CSS custom properties defined in `mockups/shared/ui.css`:

```css
/* Container and layout rules */
.container {
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 16px;
}

/* Mobile-first grid */
.grid-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 16px;
}

/* Wide tables with protected container */
.table-responsive {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
```

---

## 3. HTML Service Viewport Configuration

In `templates/backend/WebApp.gs`, ensure the viewport meta tag is added to every `HtmlOutput`:

```javascript
const output = HtmlService.createTemplateFromFile(page).evaluate();
output.addMetaTag('viewport', 'width=device-width, initial-scale=1, shrink-to-fit=no');
output.setTitle(title);
```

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

