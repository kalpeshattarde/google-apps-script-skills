---
name: gas-app-branding
description: White-label an Apps Script app - app and company name, logo upload or URL, brand colour with automatic accessible shades, address and tax id on invoices, locale and currency - through Settings → Branding, getBranding_() and UI.brand. Use when changing names, logos, colours or currency, or when removing hard-coded company details.
---

# Company branding

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Branding.gs` (`getBranding_`, `appName_`, logo storage), `Config.gs` (`APP.NAME`, `APP.BRAND`), `modules/Settings.gs` (allowlist, `settings.uploadLogo`), `mockups/shared/ui.js` → `UiKit.html` (`UI.brand`, `UI.format`), `AppShell.html`. Mockup: `mockups/admin/settings-configuration.html`. Recipe 30.

## 1. Where things live
| Value | Admins change it in | Stored as | Default |
|---|---|---|---|
| App name | Settings → Branding | `SETTING_APP_NAME` | `APP.NAME` |
| Company name, address, tax id | Settings → Branding | `SETTING_BUSINESS_NAME`, `SETTING_COMPANY_ADDRESS`, `SETTING_TAX_ID` | `APP.BRAND.COMPANY_NAME` |
| Logo | Settings → Branding (upload any photo — `UI.prepareImage` shrinks it to fit — or a URL) | `_Assets` sheet (≤ 48 KB PNG/JPEG/WebP) or `SETTING_LOGO_URL` | `APP.BRAND.LOGO_URL` |
| Colour | Settings → Branding | `SETTING_BRAND_COLOR` | `APP.BRAND.COLOR` |
| Locale, currency | Settings → General | `SETTING_LOCALE`, `SETTING_CURRENCY` | `APP.BRAND.LOCALE`, `.CURRENCY` |

Saving clears the 10-minute branding cache; properties edited by hand show within 10 minutes. Invalid stored values fall back to safe defaults (never reach CSS, `Intl` or `<img>`). For standalone pages and dialogs outside the kit's app shell, 10 ready-made themes with verified contrast live in `templates/sharable-app-templates/ui-options/` ([ui-ux-templates-guide](../../reference/ui-ux-templates-guide.md)).

## 2. Re-brand an app built on the kit
1. Open the app → Settings → Branding; fill name, company, logo, colour, address, tax id; General → locale, currency. Save.
2. Check one page at 1366 px light and 390 px dark: logo, name truncation, button colour (Settings shows the adjusted shade).
3. Favicon: only from a logo URL ending in `.png`, `.ico`, `.gif` or `.jpg` (`HtmlOutput.setFaviconUrl`); an uploaded logo cannot be one.
4. New default for future copies: edit `APP.NAME` / `APP.BRAND` in `Config.gs` (or generate with `tools/create-app.mjs`).

## 3. Make code brandable (no hard-coding)
| Instead of | Use |
|---|---|
| `'Kit Wellness'`, a GSTIN, an address in HTML/JS | `UI.brand.current().companyName / .taxId / .companyAddress` |
| `APP.NAME` in server code | `appName_()` (titles, menus), `getBranding_().companyName` (emails, documents) |
| `'en-IN'` in `toLocaleString` / `Intl` | `UI.format.locale()` |
| `'₹'`, `'INR'` in labels or formatting | `UI.format.currency()`, `UI.format.money(n)` |
| `default: 'INR'` in a schema | `default: function () { return getBranding_().currency; }` (runs at write time) |
| A coloured hex in page CSS | `var(--primary)`, `var(--primary-soft)` tokens |
| A static `<span>Company</span>` header | an id, filled in page logic from `UI.brand.current()` |

Find leftovers: `grep -rnE "'en-IN'|'INR'|₹|APP\.NAME|<company name>" src/`.

## 4. Client API (UiKit)
| Call | Does |
|---|---|
| `UI.brand.current()` | `boot.brand` (production) or the sample brand (mockups) |
| `UI.brand.apply(brand)` | Sets `--primary*` tokens for light and dark (same selectors as ui.css) and formatter defaults |
| `UI.brand.set(brand)` | Apply + fire `kit:brand` so shells redraw logo and name (live preview) |
| `UI.brand.palette(hex)` | Light/dark token values; text on/in the colour ≥ 4.5:1 (WCAG 2.2 AA) |
| `UI.brand.logo(brand, px)` | `<img>` for https/`data:image` logos, else a lettered tile |

## 5. Security and limits
- Upload: admin only; type checked by magic bytes; SVG refused (can carry script); chunks prefixed so they are never formulas.
- `DriveApp` would need the full Drive scope; the `_Assets` sheet avoids it (`DOC.driveApp` scopes; Docs Editors help: 32,000 characters per cell).
- Branding is public on public pages (the registration form shows the logo and company name) — no secrets in it.

## 6. Checklist
- [ ] No company name, currency, locale or colour hard-coded in pages, emails or documents.
- [ ] Every page applies the brand (AppShell or `UI.brand.apply`), including dialogs/sidebars.
- [ ] Light and dark checked with a light and a dark brand colour.
- [ ] Tests updated: branding values visible in boot/pages (see `tests/pages.test.mjs`).
