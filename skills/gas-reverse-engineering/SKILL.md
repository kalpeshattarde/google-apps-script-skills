---
name: gas-reverse-engineering
description: Reverse engineer any Google Sheet, complex formulas, legacy Apps Script, or third-party web app/API into clean specifications, data models, and kit applications. Inspired by Understand-Anything and REA concepts.
---

# Reverse engineering Google Sheets, Apps Script & APIs (`gas-reverse-engineering`)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file.

Use this skill when you inherit an undocumented spreadsheet, a messy legacy Apps Script project, or need to replicate an existing web app/API workflow inside Google Apps Script. Modeled after the reverse-engineering principles of **Understand-Anything** (knowledge graph extraction, mental models, business logic flows, user lifecycles) and **REA** (deep behavioral inspection, tracing inputs/outputs, network API extraction).

---

## 1. When to use this skill

| Signal / Scenario | What you have | What this skill produces |
|---|---|---|
| **Formula spaghetti** | Sheet with 50+ columns, nested `ARRAYFORMULA`, `QUERY`, `IMPORTRANGE`, `VLOOKUP` | Clean relational schema (`Schemas.gs`), fast batch queries, indexed foreign keys |
| **Monolithic legacy script** | 2,000-line single `Code.gs` with global state, unescaped HTML, hidden triggers | Modular architecture map, decoupled services, safe route handlers (`templates/backend/`) |
| **Black-box third-party tool** | Web app, form, or SaaS portal (e.g. Typeform, Zapier, Airtable, CRM) | Exact data contract, webhook schemas, API integration (`templates/integrations/`) |
| **Workflow without docs** | Team runs a multi-step business process with color-coded sheet cells | Formal state machine, role-based transitions, audit trail, automated notifications |
| **App modernization** | Client asks: "Rebuild our existing sheet into a modern web app" | Structured PRD, entity relationship diagram (ERD), kit blueprint generation answers |

---

## 2. The 5-phase reverse engineering protocol

```
Phase 1: Surface Discovery (Sheets, Formulas, Scripts, Triggers)
   │
   ▼
Phase 2: Data Flow & Formula Deconstruction (Input ➔ Calculation ➔ Output)
   │
   ▼
Phase 3: Logic & State Machine Extraction (Lifecycle, Transitions, Roles)
   │
   ▼
Phase 4: API & Network Protocol Tracing (Webhooks, Endpoints, Payloads)
   │
   ▼
Phase 5: Synthesis into Modern Architecture & Kit Blueprint Answers
```

---

## 3. Phase 1: Surface discovery & knowledge graph

Map the unknown project's mental model into three core planes:

1. **Storage plane (Sheets & tabs):**
   - List every tab name, row count, and primary use (Raw Data, Lookup Table, Calculation/Pivot, Dashboard/View).
   - Identify header rows, frozen columns, merged cells, and data validation rules.
2. **Execution plane (Scripts & triggers):**
   - Inspect script files: search for `onEdit`, `onChange`, `doGet`, `doPost`, `ScriptApp.newTrigger`.
   - Identify external dependencies: `UrlFetchApp.fetch`, `OAuth2`, `DriveApp`, `GmailApp`.
3. **Identity & access plane:**
   - Who uses the system? (Single owner, shared editors, anonymous web form submitters).
   - Where do permissions live? (Protected ranges, sheet sharing, hard-coded email checks).

---

## 4. Phase 2: Formula & calculation deconstruction

Legacy spreadsheets often hide complex business logic inside nested formulas. Deconstruct them using this translation guide:

| Sheet formula pattern | Hidden business logic | Modern kit equivalent |
|---|---|---|
| `=IMPORTRANGE("...", "Sheet!A:Z")` | Cross-file data pipeline | `templates/integrations/` or single relational database |
| `=QUERY(Data!A:Z, "select ... where...")` | Filtering and aggregation | `Db.query(table, { where, sort, limit })` |
| `=VLOOKUP(id, Lookup!A:D, 3, FALSE)` | Foreign key relationship | Ref field type (`type: 'ref', target: 'Lookup'`) |
| `=IF(status="Done", NOW(), "")` | Timestamp trigger on state change | `updatedAt` automatic field or `Jobs.gs` transition |
| `=ARRAYFORMULA(IF(LEN(A2:A), ...))` | Vectorized row calculation | Server-side computed field or virtual schema getter |
| `=LAMBDA(...) / LET(...)` | Custom functional pipeline | Typed helper function in `templates/backend/Utils.gs` |

### Formula extraction rule
Never copy fragile 200-character formulas into script `setFormula()` calls. Replace formula chains with deterministic, batch-computed JavaScript logic that writes raw values, keeping sheets fast and free of `#REF!` calculation lag.

---

## 5. Phase 3: Workflow & state machine extraction

Spreadsheet workflows usually communicate through cell fill colors, dropdowns, and manual notes. Extract the underlying formal state machine:

1. **Entity lifecycles:**
   - What triggers record creation? (Form submission, manual row entry, webhook).
   - What are the distinct statuses? (e.g. `Draft` ➔ `Submitted` ➔ `Under Review` ➔ `Approved` ➔ `Paid`).
   - Who is authorized to make each transition? (Submitter, Manager, Finance, Admin).
2. **Side-effects per transition:**
   - What notifications fire? (Email, WhatsApp message via `skills/gas-whatsapp-automatechats/SKILL.md`).
   - What documents are generated? (PDF invoice, contract, certificate).
   - What locks or validations prevent illegal transitions?

---

## 6. Phase 4: Network & API reverse engineering

When reverse engineering a third-party tool, webhook, or external API:

1. **Capture the payload:**
   - Inspect incoming requests with `tools/gas-local.mjs` or a temporary webhook receiver.
   - Record exact HTTP method, headers, query parameters, and JSON structure.
2. **Extract authentication & security:**
   - Identify auth mechanism: Bearer token, Basic auth, API key header, or HMAC signature.
   - Map secrets to Script Properties (`getSecret_('SERVICE_API_KEY')`).
3. **Idempotency & retry verification:**
   - Check if incoming webhooks provide unique event IDs (`event_id`, `delivery_id`).
   - Store incoming IDs in an idempotency cache to prevent duplicate processing.

---

## 7. Phase 5: Synthesis into kit blueprint & execution plan

Synthesize the reverse-engineered findings into standard kit artifacts:

1. **Specification document (`REVERSE_ENGINEERED_SPEC.md`):**
   - Executive summary of the legacy system.
   - Entity-relationship schema (tables, fields, foreign keys).
   - State transition matrix and business rules.
2. **App generation answers:**
   - Generate answers for `tools/create-app.mjs`:
     ```json
     {
       "blueprint": "sales-crm",
       "appName": "Modernized App",
       "tables": ["Leads", "Interactions", "Deals"],
       "authMode": "google"
     }
     ```
3. **Data migration plan:**
   - Use `skills/gas-data-migration/SKILL.md` and `templates/data/LegacyMigration.gs` to safely ingest existing production rows with legacy key preservation and audit logs.

---

## 8. Reverse engineering checklist

- [ ] Sheet tabs and row volumes cataloged.
- [ ] Nested formulas mapped to relational queries or backend functions.
- [ ] Hidden scripts, triggers, and external URLs extracted.
- [ ] Lifecycle states, allowed transitions, and role boundaries documented.
- [ ] External API/webhook payloads captured and de-duplicated.
- [ ] Target kit blueprint and database schemas finalized.
