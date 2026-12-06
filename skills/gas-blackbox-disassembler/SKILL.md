---
name: gas-blackbox-disassembler
description: Disassembles and reconstructs black-box spreadsheet formulas, undocumented webhook payloads, and monolithic Apps Script functions into clean, test-backed V8 architectures. Use when reverse-engineering complex ARRAYFORMULA/LAMBDA chains, unknown SaaS webhooks, or spaghetti Code.gs files.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` (from `skills/<name>/`).

# Black-Box Formula & Webhook Disassembler

Inspired by **REA (Reverse Engineering Assistant)**, this skill dissects opaque spreadsheet formula chains, undocumented webhook payloads, and monolithic Apps Script codebases. It extracts underlying data contracts, creates golden-master characterization tests, and reconstructs clean, lock-protected server pipelines.

---

## 1. When to use this skill

Activate this skill when:
- A spreadsheet contains brittle formula chains (`ARRAYFORMULA`, `QUERY`, `LAMBDA`, nested `VLOOKUP`/`XLOOKUP`, `IMPORTRANGE`) that slow down calculations or corrupt data under multi-user edits.
- You receive incoming webhooks from a SaaS provider (IndiaMart, WATI, Shopify, Razorpay) with incomplete documentation, and you need to determine the payload schema and idempotency key.
- A client provides a single monolithic `Code.gs` (1,000–5,000 lines) with hidden global variables and untracked side effects.
- You must guarantee **zero regression** when replacing legacy spreadsheet logic with structured server code.

---

## 2. Phase 1: Disassembling Formula Chains into Pure Logic

Spreadsheet formulas often hide complex business logic in unreadable one-liners.

### Disassembly Checklist:
1. **Extract Formula Text**: Fetch formula string via `getFormula()` or `getFormulas()`.
2. **Decompose Function Tree**: Break nested functions into sequential steps:
   - `ARRAYFORMULA(IF(ROW(A:A)=1, "Tax", ...))` $\to$ Column header + row transformation.
   - `QUERY(Data!A:Z, "SELECT ... WHERE ...", 1)` $\to$ Filter, sort, and project operations.
   - `VLOOKUP(id, Table, 3, FALSE)` $\to$ Foreign key lookup by `id`.
3. **Identify Input Columns**: Pinpoint exact source cells and ranges.
4. **Identify Output Types**: String, number, date, or boolean.

### Example: Converting an `ARRAYFORMULA` to Server-Side Batch Pipeline
Legacy spreadsheet formula in cell `F1`:
```excel
=ARRAYFORMULA(IF(ROW(A:A)=1, "Total With Tax", IF(ISBLANK(C:C), "", IF(D:D="MH", C:C*1.18, C:C*1.12))))
```

Reconstructed clean pure V8 implementation:
```javascript
// Pure transform function (idempotent, unit-testable)
function computeRowTax_(amount, stateCode) {
  if (amount === '' || amount === null || isNaN(amount)) return '';
  const num = Number(amount);
  const taxRate = (stateCode === 'MH' || stateCode === '27') ? 0.18 : 0.12;
  return Math.round(num * (1 + taxRate) * 100) / 100;
}

// Batch processor replacing calculation engine
function recalculateTotalTaxes_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Invoices');
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;

  const updates = [];
  for (let r = 1; r < values.length; r++) {
    const amount = values[r][2]; // Col C
    const state = values[r][3];  // Col D
    updates.push([computeRowTax_(amount, state)]);
  }

  // Write back in ONE atomic range call
  sheet.getRange(2, 6, updates.length, 1).setValues(updates);
}
```

---

## 3. Phase 2: Disassembling Black-Box Webhooks & APIs

When integrating with third-party webhooks without formal schemas, capture and deconstruct real payloads.

### The Inspection Relay:
Temporarily log raw incoming payloads in `doPost(e)` to an audit sheet:

```javascript
function doPost(e) {
  try {
    const rawPostData = e.postData ? e.postData.contents : '';
    const headers = e.parameter || {};

    // 1. Log raw probe for dissection
    Db.create('_WebhookProbe', {
      rawBody: rawPostData,
      queryParamJson: JSON.stringify(headers),
      receivedAt: new Date().toISOString()
    });

    // 2. Dissect schema
    const parsed = JSON.parse(rawPostData);
    const schema = inferSchemaFromPayload_(parsed);

    return ContentService.createTextOutput(JSON.stringify({ status: 'ok' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Automatic schema inference helper
function inferSchemaFromPayload_(obj, prefix) {
  prefix = prefix || '';
  const fields = [];
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const fullPath = prefix ? prefix + '.' + key : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      fields.push.apply(fields, inferSchemaFromPayload_(val, fullPath));
    } else {
      fields.push({ name: fullPath, type: Array.isArray(val) ? 'array' : typeof val, sample: val });
    }
  }
  return fields;
}
```

### Key Questions for Dissecting Webhooks:
- **Idempotency**: What field uniquely identifies this event? (`event_id`, `payment.id`, `order_number`).
- **Signature Verification**: Does the provider pass an HMAC signature header or query secret?
- **Redirects**: Does the provider follow HTTP 302 redirects? (Apps Script Web Apps answer `doPost` with a 302 redirect).

---

## 4. Phase 3: Characterization (Golden Master) Testing

Before changing any legacy calculation or monolithic function:
1. **Record Inputs and Outputs**: Capture 50–100 actual rows of existing output from the legacy sheet or function.
2. **Freeze Fixture**: Save the dataset into a test fixture file (e.g. `tests/fixtures/<name>_samples.json`).
3. **Run Characterization Assertion**: Verify that the new code produces identical outputs down to the decimal point:

```javascript
// Test characterization test
function testGoldenMasterCalculations() {
  const fixtures = [
    { inAmount: 1000, inState: 'MH', expected: 1180 },
    { inAmount: 500, inState: 'KA', expected: 560 },
    { inAmount: '', inState: 'MH', expected: '' }
  ];

  fixtures.forEach(function(fx) {
    const actual = computeRowTax_(fx.inAmount, fx.inState);
    Assert.equal(actual, fx.expected, 'Mismatch for ' + JSON.stringify(fx));
  });
}
```

---

## 5. Phase 4: Disassembling Monolithic `.gs` Files

Legacy Apps Script often consists of a single 3,000-line `Code.gs`.
1. **Identify Implicit Globals**: Look for variables declared outside functions (`var sheet = ...`).
2. **Convert to Pure Helper Objects**: Group related functions into modular namespaces:
   - `LeadService = { ... }`
   - `InvoiceEngine = { ... }`
   - `NotificationRelay = { ... }`
3. **Enforce File Load Order Invariance**: Ensure no file reads another file's global constants at top-level. Wrap registry lookups in functions.
4. **Wrap Critical Updates in Locks**: Replace unprotected `setValue` calls with `Db.withLock_`.

---

## 6. Checklist for Black-Box Reverse Engineering

- [ ] Record golden master inputs and outputs before modifying code.
- [ ] Deconstruct nested formulas into pure JavaScript transformations.
- [ ] Capture raw webhook payloads and extract explicit field types.
- [ ] Identify the idempotency key to prevent duplicate processing.
- [ ] Move calculation burden from spreadsheet cells into batch server code.
- [ ] Run characterization tests to verify 100% behavioral parity.
