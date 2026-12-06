# 07 · Validate and sanitize inputs (forms, webhooks, agents)

**Problem.** Bad emails, phone numbers without country codes, negative amounts, `role: 'admin'` smuggled into a payload, `=IMPORTXML(...)` stored as a live formula, `<script>` rendered from a sheet.

**Recommended solution.** Validate on the server with a schema (`Validate.record`), drop unknown keys, normalize (emails lower-case, phones E.164 digits), store untrusted text as text, and render with `textContent`. Client checks are UX only.

**Prerequisites.** `templates/backend/{Validate,Utils}.gs`.

## Schema-driven validation

```javascript
// In a route handler:
const clean = Validate.record(SCHEMAS.Registrations, payload.data, { mode: 'create' });
// throws AppError('VALIDATION', 'Please fix…', { email: 'Enter a valid email address.', … })
```

Supported field types: `id string text email phone url number integer money boolean date datetime enum json`, with `required min max pattern values default readOnly hidden computed unique`.

## Ad-hoc checks

```javascript
Validate.requireFields(p, ['customerId', 'amount']);            // VALIDATION with details
const amount = Validate.value({ type: 'money', min: 1 }, p.amount);
if (amount.error) throw new AppError('VALIDATION', amount.error, { amount: amount.error });
```

## Normalizers (Utils.gs)

```javascript
normalizePhone_('098765 43210')     // '919876543210' (original playbook returned '9876543210')
normalizePhone_('+1 (415) 555-2671') // '14155552671'
normalizePhone_('12345')            // '' → treat as invalid
sanitizeCellValue_('=HYPERLINK("http://evil")') // "'=HYPERLINK(...)" → stored as text
escapeHtml_('<b>Asha</b>')          // '&lt;b&gt;Asha&lt;/b&gt;' for email bodies
```

## Public endpoints (anonymous)

```javascript
if (data.website) throw new AppError('VALIDATION', 'Submission rejected.');  // honeypot
const key = ('reg:' + String(data.email).toLowerCase()).slice(0, 250);
const n = Number(CacheService.getScriptCache().get(key) || 0);
if (n >= 5) throw new AppError('RATE_LIMIT', 'Too many attempts. Try again in an hour.');
CacheService.getScriptCache().put(key, String(n + 1), 3600);
```

## Rendering (client)

```javascript
cell.textContent = row.name;                 // safe
el.append(UI.h('strong', null, row.name));   // safe
// el.innerHTML = '<b>' + row.name + '</b>'  // ← stored XSS
```
Templates: `<?= value ?>` escapes contextually; `<?!= ?>` does not — use it only for your own partials.

## Example
`Validate.record(SCHEMAS.Customers, { name: '', email: 'x@', phone: '12', admin: true }, { mode: 'create' })`
→ throws `VALIDATION` with `{ name: 'Required.', email: 'Enter a valid email address.', phone: 'Enter a valid phone number with country code.' }`; `admin` is ignored.

## Test
`node --test tests/backend.test.mjs` → "create validates…", "normalizePhone_…", "public registration…".

## Common failures
- Validating only in the browser — anyone can call `google.script.run.api(...)` from the console.
- Regex email checks that reject valid addresses: the kit uses a pragmatic pattern; don't over-tighten.
- Assuming 10 digits = India: set `APP.DEFAULT_COUNTRY_CODE`/`NATIONAL_NUMBER_LENGTH` for your market, or use a proper phone library in a backend.

## Security notes
- Formula injection is real in Sheets: `appendRow`/`setValues` turn strings starting with `=` into formulas; functions like `IMPORTXML`/`IMAGE` can exfiltrate data.
- CSV exports need the same guard for spreadsheet apps ([OWASP CSV injection](https://owasp.org/www-community/attacks/CSV_Injection)).
- Validate model output (AI) exactly like user input.

Docs: [HTML templates (escaping)](https://developers.google.com/apps-script/guides/html/templates)
