---
name: gas-lead-finder-ingestion
description: B2B lead generation, enrichment, and automated data ingestion for Google Sheets. Multi-source intake (IndiaMart, Apollo, webhooks, CSV), phone E.164 normalization, multi-layer deduplication (email, phone, domain 30-day throttle), never-contact suppression lists, and legal suffix cleaning. Use when building lead intake pipelines, scraping ingestors, and CRM import workflows.
---

# B2B Lead Finder & Ingestion Pipeline

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational architecture extracted from `apps/cold-email-engine/lead-finder/` and `src/Config.gs`.

## 1. Multi-Source Ingestion Architecture

The ingestion engine captures leads from varied inbound sources into a unified Google Sheets database:

```
[Inbound Sources]
  ├─ IndiaMart Lead API / Scraper Feed
  ├─ Apollo / LinkedIn Sales Nav CSV Export
  ├─ Webhook Ingestion (Typeform / Google Forms)
  └─ Manual In-Sheet Paste / CSV Upload
               │
               ▼
[Ingestion & Normalization Pipeline]
  1. Legal Suffix Scrubbing ("Pvt Ltd", "LLC")
  2. Phone E.164 Normalization
  3. NeverContact Suppression Gate
  4. Multi-Layer Deduplication (Email, Phone, Domain)
               │
               ▼
[Active Leads Sheet] ──> Status: 'New' ──> Campaign Drip Queue
```

---

## 2. Company Name & Field Sanitization

Raw B2B company names are full of legal noise that ruins email personalisation. Clean them on ingestion:

```javascript
function cleanCompanyName_(rawName) {
  if (!rawName) return '';
  return rawName
    .replace(/\s+(Pvt\.?\s*Ltd\.?|Private\s+Limited|Ltd\.?|LLC|Inc\.?|Corp\.?|Co\.?)$/i, '')
    .replace(/[,\.]$/, '')
    .trim();
}
```

---

## 3. Phone Number E.164 Normalization

Phone numbers arrive in diverse formats (`+91 98765-43210`, `09876543210`, `9876543210`). Normalize to strict E.164 format:

```javascript
function normalizePhoneE164_(rawPhone, defaultCountryCode = '91') {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = defaultCountryCode + digits;
  return '+' + digits;
}
```

---

## 4. Multi-Layer Deduplication Engine

Before inserting any new lead into the active `Leads` table:

1. **Email Match:** Instant rejection if the lowercase email already exists in `Leads`.
2. **Phone Match:** Rejection if the normalized E.164 phone exists.
3. **Domain 30-Day Frequency Throttle:** Only 1 contact per company domain allowed within a 30-day window to avoid spam complaints.
4. **Suppression List Check (`NeverContact`):** Leads with emails or domains on the `NeverContact` sheet are dropped immediately.

```javascript
function validateLeadForIngestion_(lead, existingRows, suppressionList) {
  const email = String(lead.email || '').trim().toLowerCase();
  const phone = normalizePhoneE164_(lead.phone);
  const domain = email.split('@')[1];

  // 1. Check suppression list
  if (suppressionList.has(email) || suppressionList.has(domain)) {
    return { accepted: false, reason: 'SUPPRESSED' };
  }

  // 2. Check existing leads
  for (let i = 0; i < existingRows.length; i++) {
    const row = existingRows[i];
    if (String(row.email).toLowerCase() === email) {
      return { accepted: false, reason: 'DUPLICATE_EMAIL' };
    }
    if (phone && normalizePhoneE164_(row.phone) === phone) {
      return { accepted: false, reason: 'DUPLICATE_PHONE' };
    }
  }

  return { accepted: true, cleanLead: Object.assign({}, lead, { email, phone }) };
}
```

---

## 5. Verification Checklist

- [ ] Legal suffixes ("Pvt Ltd", "LLC") stripped from company names.
- [ ] Phone numbers formatted to E.164 with valid country prefixes.
- [ ] Emails lowercased and verified against the `NeverContact` suppression list.
- [ ] Ingestion wrapped in `Db.withLock_` to prevent duplicate concurrent writes.
- [ ] New leads initialized with clean lifecycle status (`New`).
