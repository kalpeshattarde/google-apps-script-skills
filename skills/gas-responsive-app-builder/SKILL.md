---
name: gas-responsive-app-builder
description: Build and review responsive Google Apps Script HTML Service interfaces for desktop, laptop, tablet and mobile. Use for layouts, navigation, tables, forms, dialogs, dashboards, touch interactions or cross-viewport UI defects.
---

# Responsive Apps Script frontend

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `mockups/shared/ui.css`, `mockups/shared/ui.js`, `templates/frontend/UiKit.html`, `templates/frontend/pages/` and `skills/gas-responsive-app-builder/viewport-matrix-guide.md`.
## Inspect context first
Determine whether the screen is a standalone web app, Sheets sidebar (~300 px), dialog, Workspace add-on, or an external frontend. Check catalog compatibility and limitations. Do not design a desktop dashboard for a narrow sidebar. Apps Script HTML Service runs in a sandboxed iframe; external resources must use HTTPS and navigation must follow the HTML Service rules.

## Reuse the design system
Use existing UI CSS tokens, components, icons and chart utilities. Avoid adding a second styling framework, CDN or duplicate component library without reason. Follow the project's HTML partial conventions. Include viewport metadata through the supported HtmlOutput meta-tag approach used by the kit. Use semantic HTML, native controls, labels, visible focus and appropriate ARIA.

## Layout rules
- Prefer mobile-first CSS, Grid/Flexbox, `minmax(0, 1fr)`, `min-width: 0`, `max-width: 100%`, `clamp()` and content-driven breakpoints.
- Avoid fixed page widths/heights and absolute positioning for primary layout; fixed icon/control sizes are acceptable.
- At narrow widths, collapse navigation, stack filters/forms, fit dialogs to the viewport and use clear touch targets.
- For wide tables choose deliberately: prioritized columns, stacked row cards, detail view, or a labelled scroll container. Never hide important fields without another way to access them.
- Prevent overflow in grids, flex children, code, URLs, long names, large INR amounts and translated text.
- Charts must resize, expose readable legends and offer table/text alternatives; don't rely on color alone.
- Check portrait/landscape where relevant, zoom/text scaling where feasible, and light/dark themes.

## Verification
At minimum use existing headless browser tools at 320x700, 390x844, 430x932, 768x1024, 1366x768 and 1920x1080 where relevant. Use 1366 and 390 in light/dark as the kit baseline. A template rendered outside Apps Script needs the viewport tag that `WebApp.gs` adds with `addMetaTag` (guide §3); without it a phone-sized browser lays the page out 980 px wide and the check proves nothing. Check overflow, clipping, overlap, navigation and readability. Capture screenshots for changed pages. Test only browsers actually available; Chromium is not proof of Safari/Firefox compatibility.

Exercise realistic long values and loading, empty, success, validation failure, permission denied, server failure, slow response and repeated clicks. Test keyboard navigation/focus. Use textContent or safe DOM construction, never untrusted data in innerHTML. Disable duplicate submissions and guard stale responses.

## Definition of done
Supported contexts and primary workflows fit; relevant viewports pass overflow/layout checks and screenshot review; actions/forms work without console errors in tested flows; keyboard/labels/focus/error states/chart alternatives are usable; record browsers/viewports/themes tested. Never claim universal device compatibility from a limited test matrix.
