# Business Data Modeling in Google Apps Script

This guide covers relational modeling, data validation, concurrency, and schema migrations using Google Sheets as a database store.

---

## 1. Schema Declaration Pattern

Tables are declared in `templates/data/Schemas.gs`:

```javascript
const SCHEMAS = {
  Members: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['name', 'email', 'phone', 'memberNumber', 'plan', 'status'],
    fields: {
      id: { type: 'id' },                                 // UUID v4 generated on insert
      memberNumber: { type: 'string', required: true, unique: true, max: 40 },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', required: true, unique: true },
      phone: { type: 'phone' },
      plan: { type: 'enum', values: ['Standard', 'Premium', 'VIP', 'Annual', 'Monthly'], default: 'Standard', required: true },
      status: { type: 'enum', values: ['Active', 'Pending', 'Grace Period', 'Expired', 'Cancelled'], default: 'Pending' },
      joinedDate: { type: 'date', required: true },
      renewalDate: { type: 'date', required: true },
      fee: { type: 'money', min: 0 },
      autoRenew: { type: 'boolean', default: false },
      emailOptIn: { type: 'boolean', default: true },
      notes: { type: 'text', max: 4000 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  }
};
```

---

## 2. Field Types & Validation Reference

| Type | Validated By | Storage in Sheet | Behavior |
|---|---|---|---|
| `id` | `Validate.id_` | Text string | Generated automatically as UUID on insert |
| `string` | `Validate.string_` | Plain text | Escapes leading `= + - @` formula injection chars |
| `text` | `Validate.string_` | Long text | Textarea fields, capped at max chars |
| `email` | `Validate.email_` | Plain text | Normalized to lowercase, validated format |
| `phone` | `Validate.phone_` | Plain text | Stored with international prefix |
| `date` | `Validate.date_` | `yyyy-MM-dd` text | Script time zone compliant |
| `datetime` | `Validate.datetime_` | ISO timestamp string | `auto: 'create'` / `auto: 'update'` |
| `money` | `Validate.money_` | Numeric value | Rounded to 2 decimals |
| `integer` | `Validate.integer_` | Whole number | Bounds enforced via `min` / `max` |
| `boolean` | `Validate.boolean_` | Boolean (`TRUE`/`FALSE`) | Defaults applied if omitted |
| `enum` | `Validate.enum_` | Text string | Strictly validated against `values` array |
| `ref` | `Validate.ref_` | Text string | Key of linked record; validated on create/update via `Db.options` |
| `autonumber` | `Db.assignNumbers_` | Plain text (`@`) | Formatted sequential numbers (`prefix`, `digits`) assigned under lock |
| `image` | `Validate.image_` | Text string | Holds `app-image:<id>` or `https://` URL; thumbnail & upload support |
| `json` | `Validate.json_` | JSON string | Serialized on save, parsed on read |

---

## 3. Concurrency & Write Locks

Google Sheets does not have built-in row-level locking. All mutations must acquire a script lock:

```javascript
Db.withLock_(function() {
  // Read existing state
  const member = Db.get('Members', id);
  if (member.status === 'Cancelled') throw new AppError('CONFLICT', 'Member is cancelled.');
  
  // Safe write
  return Db.update('Members', id, { status: 'Active', renewedAt: new Date().toISOString() });
});
```

---

## 4. Google Sheets Scale Limits

| Aspect | Operational Limit | Mitigation Strategy |
|---|---|---|
| **Total Cells** | 10,000,000 cells per spreadsheet | Archive old rows to separate yearly archive sheets |
| **Hot Table Size** | ~25,000–50,000 rows | Use server-side pagination (`Db.query` with `pageSize: 25`) |
| **Simultaneous Writes** | ~20–30 writes per minute | Short locks, in-memory de-duplication, batch operations |
| **Execution Timeout** | 6 minutes per script run | Checkpointed jobs via `Jobs.gs` |
| **When to Migrate** | > 100k rows, sub-second complex joins | BigQuery or Cloud SQL via `gas-data-scale` |

