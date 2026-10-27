---
name: gas-company-setup-wizard
description: Decouples administrative company setup from the operational frontend. Guides building in-sheet dialogs for founder/owner profiles, Drive CDN photo uploading, social media links & clickable PDF footer icons, dual presets, and tax/banking tokens.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file.

# Company Setup Wizard & Branding Decoupling

## Overview

When building sharable Google Apps Script business applications (such as invoice trackers, quotation generators, sales CRMs, booking engines, or client portals), business owners must configure their legal entity name, registered address, tax identification (GSTIN/VAT/EIN), currency, bank account, and branding logo.

**The Anti-Pattern:** Placing administrative setup forms directly inside the primary operational web application (`Index.html`). This creates UI clutter, increases page weight, confuses staff or clients, and introduces security risks where operational users might alter official billing profiles.

**The Solution:** Decouple administrative company configuration from the operational frontend:
1. **Isolated Admin Modal in Google Sheets:** Business owners configure their profile inside a dedicated, container-bound dialog (`SpreadsheetApp.getUi().showModalDialog()`).
2. **Drive CDN Image Uploader:** Owners upload logos, favicons, banners, letterheads, profile pictures, stamps, signatures, and payment QR codes directly to Google Drive, instantly generating permanent, high-speed CDN URLs (`https://lh3.googleusercontent.com/d/{fileId}`) that embed reliably in web apps and PDFs without multi-account auth prompts.
3. **Dual Global & Selected Country Presets:** Instant one-click presets for India 🇮🇳 (INR ₹, GSTIN/PAN, IFSC, UPI QR, +5:30 Kolkata, DD/MM/YYYY), United States 🇺🇸 (USD $, EIN, Routing, MM/DD/YYYY), United Kingdom 🇬🇧 (GBP £, VAT, Sort Code, DD/MM/YYYY), UAE 🇦🇪 (AED, TRN, IBAN), Singapore 🇸🇬 (SGD, UEN, PayNow), and Global Multi-Currency 🌍 (USD, UTC, YYYY-MM-DD).
4. **Standard Script Properties Persistence:** Values are validated and stored in `PropertiesService.getScriptProperties()` under standard `SETTING_*` keys.
5. **Clean Operational Frontend:** The main web app (`Index.html`) contains zero administrative setup forms; it simply consumes resolved tokens via `Branding.get()` or `loadCompanySettings()`.

---

## Architecture: Decoupled Setup vs. Operational Frontend

```
+-----------------------------------------------------------------------------------+
|                           ADMINISTRATIVE SETUP (SHEET CONTEXT)                    |
|                                                                                   |
|  Google Sheets Menu -> [ ⚙️ App Admin ] -> [ 🏢 Company Setup & Visual Identity ]  |
|                                     │                                             |
|                                     ▼                                             |
|                     CompanySetup.html (Modal Dialog)                              |
|   Tabs: Identity & Assets | Region & Time | Tax & Legal | Bank & Pay | Invoices   |
|   Modes: [ 🎯 Selected Country Preset ]  |  [ 🌍 Global Multi-Currency ]         |
|                                     │                                             |
|          ┌──────────────────────────┴──────────────────────────┐                  |
|          ▼                                                     ▼                  |
|  Google Drive CDN Uploader                            saveCompanySettings(form)   |
|  Folder: '[App] - Brand Assets'                                │                  |
|  Direct: lh3.googleusercontent.com/d/{id}                      ▼                  |
|          │                                      CompanySetup.gs (Validation)     |
|          │                                                     │                  |
|          └──────────────────────────┬──────────────────────────┘                  |
|                                     ▼                                             |
|        ┌────────────────────────────┴────────────────────────────┐                |
|        ▼                                                         ▼                |
| PropertiesService (SETTING_*)                             Settings Sheet Tab     |
| (Encrypted, Admin-Only)                                   (Human-Readable)        |
+-----------------------------------------------------------------------------------+
                                      │
                                      ▼
                        Branding.invalidate() / Cache Clear
                                      │
        ┌─────────────────────────────┼─────────────────────────────┐
        ▼                             ▼                             ▼
+───────────────────+       +───────────────────+       +───────────────────+
|   CLEAN WEB APP   |       |   DOCUMENT ENGINE |       |   PAYMENTS & UPI  |
|    Index.html     |       |  DocMergeEngine   |       |    Payments.gs    |
|                   |       |                   |       |                   |
| Consumes brand    |       | Injects {{TaxId}} |       | Uses currency,    |
| tokens & avatar   |       | & letterhead into |       | UPI ID & Drive QR |
| for clean header  |       | PDF invoices      |       | for remittances   |
+───────────────────+       +───────────────────+       +───────────────────+
```

---

## Photo Uploader & Google Drive CDN Engine

### The Problem with Google Drive Links
Standard Google Drive share links (`drive.google.com/file/d/{id}/view`) fail when embedded inside HTML `<img src="...">` tags or headless PDF rendering engines because Google triggers multi-account OAuth redirection loops.

### The Solution: Direct Google UserContent CDN Links
When an asset is uploaded via `CompanySetup.uploadAsset()`, Google Apps Script:
1. Creates or locates the dedicated container folder: `[AppName] - Brand Assets` in Google Drive.
2. Writes the file blob with clean sanitization.
3. Sets public view permission: `file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW)`.
4. Returns the direct Google UserContent CDN link:
   ```
   https://lh3.googleusercontent.com/d/{fileId}
   ```
This direct CDN link:
- Supports cross-origin resource sharing (CORS).
- Embeds directly into `<img>` tags in web apps, email templates, and `PdfEngine.gs`.
- Avoids Google multi-account cookie confusion.
- Remains permanently stored in the owner's Google Drive.

### Quick-Apply Branding Targets
The uploader provides instant 1-click binding to any branding target:
- 👤 **Profile Picture:** Authorised signatory avatar (`SETTING_PROFILE_PIC_URL`).
- ✨ **Company Logo:** Header and document branding logo (`SETTING_LOGO_URL`).
- 🌐 **Favicon:** Browser tab icon (`SETTING_FAVICON_URL`).
- 🖼️ **Top Banner:** Portal hero and banner image (`SETTING_BANNER_URL`).
- 📄 **Letterhead:** Formal document header (`SETTING_LETTERHEAD_URL`).
- 🛡️ **Official Stamp:** Legal stamp for bills and contracts (`SETTING_STAMP_URL`).
- ✍️ **Digital Signature:** Transparent PNG signature (`SETTING_SIGNATURE_URL`).
- 💳 **Payment QR:** Instant UPI or settlement QR code (`SETTING_PAYMENT_QR_URL`).

---

## Dual Setup Modes: Global vs. Selected Country

Business templates must support both domestic operations and international clients. The setup dialog provides two distinct configuration profiles:

### 1. Selected Country Profile (Domestic Localization)
Pre-configured presets adapt field labels, tax placeholders, banking rails, timezones, and date formats instantly:

| Country | Currency | Timezone & Offset | Date Format | Tax ID Label | Bank Code Label | Payment Rails |
|---|---|---|---|---|---|---|
| **India 🇮🇳** | `INR (₹)` | `Asia/Kolkata (+05:30)` | `DD/MM/YYYY` | GSTIN / PAN | IFSC Code | UPI ID & UPI QR |
| **United States 🇺🇸** | `USD ($)` | `America/New_York (-05:00)` | `MM/DD/YYYY` | EIN / Federal Tax ID | Routing (ABA) | ACH, Wire, Zelle |
| **United Kingdom 🇬🇧** | `GBP (£)` | `Europe/London (+00:00)` | `DD/MM/YYYY` | VAT Registration No | Sort Code | BACS, Faster Pay |
| **UAE 🇦🇪** | `AED` | `Asia/Dubai (+04:00)` | `DD/MM/YYYY` | TRN | SWIFT / BIC | IBAN Wire |
| **Singapore 🇸🇬** | `SGD (S$)` | `Asia/Singapore (+08:00)` | `DD/MM/YYYY` | UEN / GST Reg | Bank & Branch Code | PayNow, FAST |
| **European Union 🇪🇺** | `EUR (€)` | `Europe/Paris (+01:00)` | `DD/MM/YYYY` | EU VAT ID / VIES | BIC / SWIFT | SEPA Wire |

### 2. Global Profile (Cross-Border / Multi-Currency)
- Standard ISO 4217 currencies (USD, EUR, GBP, AUD, CAD, JPY).
- Universal Tax ID / VAT format.
- SWIFT / BIC / IBAN cross-border banking.
- UTC standard time and ISO 8601 date formatting (`YYYY-MM-DD`).

---

## Configuration Property Contracts

All business applications standardise on these `SETTING_*` keys:

| Property Key | Type / Pattern | Default | Description |
|---|---|---|---|
| `SETTING_SETUP_MODE` | `'GLOBAL'` \| `'COUNTRY'` | `'GLOBAL'` | Active configuration profile mode |
| `SETTING_SELECTED_COUNTRY` | `string` (e.g. `'GLOBAL'`, `'IN'`, `'US'`) | `'GLOBAL'` | Active country preset identifier |
| `SETTING_BUSINESS_NAME` | `string` (min 2 chars) | `APP.BRAND.COMPANY_NAME` | Official legal business name for invoices & tax docs |
| `SETTING_APP_NAME` | `string` | `APP.NAME` | Customer-facing trade / application title |
| `SETTING_FOUNDER_NAME` | `string` | `'Kalpesh Attarde'` | Personal name of founder or authorised signatory |
| `SETTING_FOUNDER_TITLE` | `string` | `'Founder & Lead Architect'` | Signatory designation (CEO, Director, Proprietor) |
| `SETTING_FOUNDER_EMAIL` | `email` pattern | `""` | Direct contact email of founder |
| `SETTING_FOUNDER_PHONE` | `string` | `""` | Direct contact telephone / WhatsApp |
| `SETTING_TAGLINE` | `string` | `'CRM · AUTOMATION · DASHBOARDS'` | Corporate tagline printed on letterheads |
| `SETTING_WEBSITE_URL` | `url` pattern | `'https://akceleratehq.com'` | Corporate website URL |
| `SETTING_PRINT_WEBSITE` | `'true'` \| `'false'` | `'true'` | Print website icon in PDF footer |
| `SETTING_PERSONAL_PORTFOLIO_URL` | `url` pattern | `""` | Founder personal portfolio URL |
| `SETTING_PRINT_PERSONAL_PORTFOLIO` | `'true'` \| `'false'` | `'false'` | Print personal portfolio icon in PDF footer |
| `SETTING_COMPANY_PORTFOLIO_URL` | `url` pattern | `""` | Company work / portfolio URL |
| `SETTING_PRINT_COMPANY_PORTFOLIO` | `'true'` \| `'false'` | `'false'` | Print company portfolio icon in PDF footer |
| `SETTING_LINKEDIN_URL` | `url` pattern | `""` | LinkedIn profile or company URL |
| `SETTING_PRINT_LINKEDIN` | `'true'` \| `'false'` | `'true'` | Print LinkedIn icon in PDF footer |
| `SETTING_TWITTER_URL` | `url` pattern | `""` | X / Twitter profile URL |
| `SETTING_PRINT_TWITTER` | `'true'` \| `'false'` | `'false'` | Print X icon in PDF footer |
| `SETTING_INSTAGRAM_URL` | `url` pattern | `""` | Instagram profile URL |
| `SETTING_PRINT_INSTAGRAM` | `'true'` \| `'false'` | `'false'` | Print Instagram icon in PDF footer |
| `SETTING_YOUTUBE_URL` | `url` pattern | `""` | YouTube channel URL |
| `SETTING_PRINT_YOUTUBE` | `'true'` \| `'false'` | `'false'` | Print YouTube icon in PDF footer |
| `SETTING_FACEBOOK_URL` | `url` pattern | `""` | Facebook page URL |
| `SETTING_PRINT_FACEBOOK` | `'true'` \| `'false'` | `'false'` | Print Facebook icon in PDF footer |
| `SETTING_PROFILE_PIC_URL` | `url` pattern (Drive CDN) | `""` | Founder photo / avatar URL |
| `SETTING_FAVICON_URL` | `url` pattern (.ico/.png) | `""` | Application favicon icon URL |
| `SETTING_LOGO_URL` | `url` pattern (Drive CDN) | `""` | Official company logo URL |
| `SETTING_BANNER_URL` | `url` pattern (Drive CDN) | `""` | Top header / portal hero banner URL |
| `SETTING_LETTERHEAD_URL` | `url` pattern (Drive CDN) | `""` | Full-width letterhead header banner URL |
| `SETTING_STAMP_URL` | `url` pattern (Drive CDN) | `""` | Official company stamp or seal image URL |
| `SETTING_SIGNATURE_URL` | `url` pattern (Drive CDN) | `""` | Transparent PNG digital signature URL |
| `SETTING_PAYMENT_QR_URL` | `url` pattern (Drive CDN) | `""` | Payment / UPI QR code image URL |
| `SETTING_BRAND_COLOR` | `^#[0-9a-fA-F]{6}$` | `'#0f766e'` | Primary brand hex color for UI and headers |
| `SETTING_COMPANY_ADDRESS` | `string` (multi-line) | `""` | Registered corporate physical address |
| `SETTING_TAX_ID` | `string` | `""` | GSTIN, VAT, EIN, or national tax identifier |
| `SETTING_REGISTRATION_NO` | `string` | `""` | Corporate registration, CIN, or MSME number |
| `SETTING_SUPPORT_EMAIL` | `email` pattern | `APP.BRAND.SUPPORT_EMAIL` | Support & billing inquiry email |
| `SETTING_PHONE` | `string` | `""` | Official corporate phone number |
| `SETTING_CURRENCY` | `^[A-Z]{3}$` (ISO 4217) | `'USD'` / `'INR'` | Accounting currency code |
| `SETTING_CURRENCY_SYMBOL` | `string` | `'$'` / `'₹'` | Currency symbol printed on documents |
| `SETTING_LOCALE` | BCP 47 locale tag | `'en-US'` / `'en-IN'` | Regional formatting for dates and numbers |
| `SETTING_TIMEZONE` | IANA timezone ID | `'UTC'` | Application timezone (e.g. UTC, +5:30 Asia/Kolkata) |
| `SETTING_TIMEZONE_OFFSET` | `^[+-]\d{2}:\d{2}$` | `'+00:00'` | UTC offset string |
| `SETTING_DATE_FORMAT` | Date format string | `'YYYY-MM-DD'` | Date format (YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY) |
| `SETTING_TIME_FORMAT` | `'12-hour'` \| `'24-hour'` | `'24-hour'` | Time format (24-hour vs 12-hour) |
| `SETTING_BANK_NAME` | `string` | `""` | Bank name for remittances |
| `SETTING_ACCOUNT_HOLDER` | `string` | `""` | Beneficiary account name |
| `SETTING_BANK_ACCOUNT` | `string` | `""` | Bank account number or IBAN |
| `SETTING_BANK_IFSC` | `string` | `""` | IFSC, SWIFT, Routing, or Sort Code |
| `SETTING_UPI_ID` | `string` | `""` | UPI ID or payment link for instant settlement |
| `SETTING_DOC_PREFIX` | `^[A-Za-z0-9_-]{1,10}$` | `'INV-'` | Document prefix prepended to sequential numbers |
| `SETTING_PAYMENT_TERMS` | `string` | Standard terms | Standard footnote printed on invoices and quotes |

---

## Implementation Procedure

### 1. Install Core Modules

Copy the reusable modules into your project:
- Backend: `templates/sharable-app-templates/core/CompanySetup.gs`
- Frontend Dialog: `templates/sharable-app-templates/core/CompanySetup.html`

### 2. Register Spreadsheet Menus & First-Run Prompts

In `Code.gs` (or your template entry point), wire `onOpen()`:

```javascript
function onOpen() {
  var ui = SpreadsheetApp.getUi();

  // Create isolated admin menu
  ui.createMenu('⚙️ App Admin')
    .addItem('🏢 Company Setup & Visual Identity', 'openCompanySetupDialog')
    .addToUi();

  // Non-intrusive prompt if company details have not been set
  checkCompanySetupPrompt();
}
```

### 3. Consume Settings in Document Merging & Invoicing

Never hardcode company tax or bank details in document generation. In `DocMergeEngine.gs` or PDF generators:

```javascript
function generateInvoiceData(invoiceRecord, clientRecord) {
  var config = CompanySetup.getSettings();

  return {
    // Company profile from CompanySetup
    CompanyName: config.businessName,
    CompanyAddress: config.companyAddress,
    CompanyTaxId: config.taxId,
    SupportEmail: config.supportEmail,
    FounderName: config.founderName,
    LogoUrl: config.logoUrl,
    StampUrl: config.stampUrl,
    SignatureUrl: config.signatureUrl,
    BankName: config.bankName,
    AccountNumber: config.accountNumber,
    BankCode: config.bankIfsc,
    UpiId: config.upiId,

    // Invoice specifics
    InvoiceNumber: config.docPrefix + invoiceRecord.serial,
    Currency: config.currency,
    CurrencySymbol: config.currencySymbol,
    Terms: config.paymentTerms,
    FormattedDate: CompanySetup.formatDateTime(invoiceRecord.date),

    // Clickable brand social icons for PDF footers
    SocialFooterHtml: CompanySetup.getPdfFooterSocialHtml(),

    // Client details
    ClientName: clientRecord.name,
    ClientAddress: clientRecord.address
  };
}
```

### 4. Social Media & Clickable PDF Footer Icons

Business owners configure social and portfolio URLs with explicit "Print in PDF footer" checkboxes. The setup wizard generates lightweight, clickable hyperlinks that render crisply across PDF viewers:

```javascript
// Retrieve active links list:
var links = CompanySetup.getSocialLinks();
// Returns: [ { id: 'website', label: 'Website', url: 'https://...', print: true, icon: '🌐' }, ... ]

// Generate formatted HTML string for PDF/document footers:
var footerHtml = CompanySetup.getPdfFooterSocialHtml();
// Output: '<a href="..." target="_blank">🌐 Website</a> &bull; <a href="..." target="_blank">🔗 LinkedIn</a>'
```

### 5. Keep the Operational Web App Clean

In the main web app (`Index.html`), omit all configuration inputs. The frontend simply fetches brand tokens during startup:

```javascript
// Client-side initialization in Index.html
function initApp() {
  google.script.run
    .withSuccessHandler(function(brand) {
      document.title = brand.appName;
      document.getElementById('headerTitle').textContent = brand.appName;
      if (brand.logoUrl) {
        var logoEl = document.getElementById('headerLogo');
        logoEl.src = brand.logoUrl;
        logoEl.style.display = 'block';
      }
      if (brand.profilePicUrl) {
        var avatarEl = document.getElementById('userAvatar');
        avatarEl.src = brand.profilePicUrl;
        avatarEl.style.display = 'block';
      }
      document.documentElement.style.setProperty('--primary', brand.brandColor);
    })
    .loadCompanySettings();
}
```

---

## Verification & Testing Checklist

- [ ] **Menu Accessibility:** "⚙️ App Admin" → "🏢 Company Setup & Visual Identity" opens an 820x680 modal dialog in Google Sheets.
- [ ] **Dual Setup Modes:** Switching between "Selected Country" and "Global" adapts currency, timezone, date formats, and banking labels instantly.
- [ ] **Country Presets:** Clicking India 🇮🇳 sets INR, +5:30 Asia/Kolkata, DD/MM/YYYY, GSTIN, and IFSC. Clicking USA 🇺🇸 sets USD, -05:00 Eastern, MM/DD/YYYY, EIN, and Routing.
- [ ] **Drive CDN Image Upload:** Choosing a photo uploads the file into `[AppName] - Brand Assets` in Google Drive with public view permissions and yields a `https://lh3.googleusercontent.com/d/{fileId}` direct CDN URL.
- [ ] **Quick-Apply Buttons:** Clicking "Set as Logo", "Set as Favicon", or "Set as Profile Picture" populates the respective input and updates live preview immediately.
- [ ] **Time & Date Formatting:** `CompanySetup.formatDateTime()` outputs formatted timestamps conforming to the configured timezone and date/time patterns.
- [ ] **Clean Frontend Guarantee:** Inspecting `Index.html` verifies zero administrative setup forms or bank account input fields exist.
