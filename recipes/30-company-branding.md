# 30 · Company branding: name, logo, colours, locale and currency

**Problem.** The same app is used by different companies (or one company renames itself). Names, logos, invoice headers, colours, number formats and currencies are hard-coded in pages and emails, so every change is a code change and a redeploy.

**Recommended solution.** One server function resolves the branding (`getBranding_()` in `Branding.gs`); every page gets it in its boot data and applies it with `UI.brand.apply()`; admins change it in **Settings → Branding**. Nothing in pages, emails or invoices names a company directly.

**Prerequisites.** Backend templates (`Branding.gs` is core). For the admin screen: `templates/modules/Settings.gs` and the Settings page. Mockup: `mockups/admin/settings-configuration.html` (Branding section with live preview).

## 1. Where each value comes from

| Value | Script Property (set by Settings) | Default in `Config.gs` | Used by |
|---|---|---|---|
| App name | `SETTING_APP_NAME` | `APP.NAME` | Navigation, browser tab title ("Page · App"), sheet menu, reset emails |
| Company name | `SETTING_BUSINESS_NAME` | `APP.BRAND.COMPANY_NAME` (else the app name) | Invoices, receipts, public pages, email sender name |
| Address, tax id | `SETTING_COMPANY_ADDRESS`, `SETTING_TAX_ID` | — | Invoice header |
| Logo | uploaded (`_Assets` sheet) or `SETTING_LOGO_URL` | `APP.BRAND.LOGO_URL` | Navigation, sign-in screen, invoices; favicon when the URL ends in `.png`, `.ico`, `.gif` or `.jpg` |
| Colour | `SETTING_BRAND_COLOR` | `APP.BRAND.COLOR` | `--primary` tokens (buttons, links, focus) |
| Locale, currency | `SETTING_LOCALE`, `SETTING_CURRENCY` | `APP.BRAND.LOCALE`, `.CURRENCY` | `UI.format.money/number/date`, new Payments rows (`Schemas.gs` function default) |

`getBranding_()` re-checks every value (colour `#rrggbb`, locale tag, ISO 4217 code, `https:` URL) before it reaches CSS, `Intl` or `<img src>`, and caches the result for 10 minutes. `settings.save` clears the cache; a property edited by hand in Project Settings shows up within 10 minutes.

## 2. Server: read it, don't hard-code it

```javascript
const brand = getBranding_();              // { appName, companyName, companyAddress, taxId, supportEmail, locale, currency, color, logoUrl, logo }
const name = appName_();                   // safe in menus and simple triggers (falls back to APP.NAME)
// Schemas.gs: new rows get the company currency at write time
currency: { type: 'string', pattern: /^[A-Z]{3}$/, default: function () { return getBranding_().currency; } }
```

`renderPage_()` (WebApp.gs) puts `brand` into every page's boot JSON and sets the title to `<page title> · <app name>`. `HtmlOutput.setFaviconUrl` needs a URL whose extension names the image type, so an uploaded logo (a `data:` URI) cannot be the favicon.

## 3. Client: apply it once, use it everywhere

`AppShell.html` calls `UI.brand.apply(UI.brand.current())` before the page draws. In page code:

```javascript
const brand = UI.brand.current();                       // boot.brand (production) or MockData.brand (mockups)
UI.brand.logo(brand, 40);                               // <img> for an https/data:image logo, else a lettered tile
UI.format.money(1200);                                  // company locale + currency
new Date(iso).toLocaleDateString(UI.format.locale());   // never hard-code 'en-IN'
'Amount (' + UI.format.currency() + ')';                // labels
UI.brand.set(newBrand);                                 // live preview; shells redraw on the 'kit:brand' event
```

**Colour and accessibility.** `UI.brand.palette(hex)` moves the chosen colour toward black (light theme) or white (dark theme) until text on it and links in it reach 4.5:1 contrast (WCAG 2.2 AA, `DOC.wcagContrast`), and derives hover and soft shades. A light yellow becomes a readable dark gold for buttons; the Settings page says which shade is used. The default `#0f766e` keeps the hand-tuned tokens of `ui.css`.

## 4. Logo upload without a Drive scope

`DriveApp.createFile` needs the full `https://www.googleapis.com/auth/drive` scope. The kit stores the uploaded logo in the internal sheet `_Assets` instead (spreadsheet scope only):

- PNG, JPEG or WebP, at most 48 KB, checked by magic bytes; SVG is refused (it can carry script).
- base64 in 20,000-character chunks, each prefixed `b64:` so a chunk starting with `+` or `=` is never read as a formula. The Docs Editors help gives a 32,000-character cell limit.
- Served as a `data:image/…;base64,` URI inside the boot data (cached with the rest of the branding, under CacheService's 100 KB per value).

## 5. Checklist

- [ ] No company name, currency symbol, locale or colour written in page code, emails or documents.
- [ ] New money fields default to `getBranding_().currency`.
- [ ] After branding changes: check one page at 390 px in dark mode (logo and name truncate, nothing overflows).
- [ ] Tests: `tests/backend.test.mjs` (defaults, invalid values, titles, favicon), `tests/modules.test.mjs` (settings validation, logo upload), `tests/browser.test.mjs` (contrast for any colour, live preview), `tests/pages.test.mjs` (every page re-branded).
