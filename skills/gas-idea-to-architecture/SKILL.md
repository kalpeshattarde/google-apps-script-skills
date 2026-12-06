---
name: gas-idea-to-architecture
description: Transform raw startup and business ideas into complete Google Apps Script architectures, data models, UI flows, and execution plans within platform quotas. Use for ideation and scoping new applications.
---

# New idea to Google Apps Script architecture (`gas-idea-to-architecture`)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file.

Use this skill when you have a fresh idea, a new business requirement, or a startup concept and need to architect it into a robust, scalable Google Apps Script application. This skill prevents over-engineering, avoids architectural dead-ends, and ensures the planned app operates seamlessly within Google platform constraints.

---

## 1. When to use this skill

- You have a raw business idea ("I want an Uber for dog walkers in my company", "I need an automated billing portal for tutors").
- You are starting a greenfield project and deciding whether Google Apps Script is the right platform.
- You need to translate vague feature requests into structured database schemas, role models, and UI pages.
- You want an actionable development prompt ready to give to an AI coding assistant.

---

## 2. The 6-step ideation-to-architecture journey

```
Step 1: Product Scoping & Value Hypothesis
   │
   ▼
Step 2: Feasibility & Platform Quota Check
   │
   ▼
Step 3: Entity-Relationship & Schema Design
   │
   ▼
Step 4: UI Navigation & Interaction Flow Selection
   │
   ▼
Step 5: Blueprint & Feature Module Composition
   │
   ▼
Step 6: AI Agent Execution Prompt & Roadmap Generation
```

---

## 3. Step 1: Product scoping & user persona framing

Clarify core constraints with the 5 foundational questions:

1. **Target audience:** Internal company team (Workspace domain), external public customers, or mixed?
2. **Access surface:** Embedded in Google Sheets/Docs (sidebar/dialog), standalone mobile-first web app, or automated background worker?
3. **Data velocity:** Expected transactions per day? (< 500 = pure Sheets; 500–50,000 = sharded/indexed Sheets; > 50,000 = BigQuery/Cloud SQL via `skills/gas-data-scale/SKILL.md`).
4. **Primary interaction:** Data entry form, Kanban board, approval pipeline, or analytical dashboard?
5. **Third-party touchpoints:** WhatsApp, payment gateway, Google Calendar, or PDF generation?

---

## 4. Step 2: Feasibility & quota reality check

Validate the concept against Google Apps Script platform limits before writing code:

| Requirement | Platform limit | Safe architecture pattern |
|---|---|---|
| Background jobs | 6 min maximum per execution | Lease-based chunked jobs via `templates/backend/Jobs.gs` |
| Email volume | 100/day (free), 1,500/day (Workspace) | Batch queuing + WhatsApp fallback via `skills/gas-whatsapp-automatechats/SKILL.md` |
| Realtime push | No persistent WebSockets | Short polling, SSE edge relay (`templates/edge/`), or trigger polling |
| Heavy public traffic | 30 concurrent executions per user | Caching (`CacheService`), static pre-rendering, or external DB |
| File storage | Drive storage & quota limits | Google Drive CDN photo hosting (`skills/gas-image-urls/SKILL.md`) |

If the idea strictly requires WebSockets, sub-second SLAs for 10,000 simultaneous users, or long audio/video processing, guide the user to hybrid architectures (edge relay or Cloud Run worker).

---

## 5. Step 3: Entity-relationship & schema design

Model domain entities into relational tables with strict typing:

1. **Identity & primary keys:** Every table must have an `id` (`rec_...`), `createdAt` (ISO string), and `updatedAt`.
2. **Autonumber formats:** Human-readable codes for business records (e.g. `INV-0001`, `TKT-0100`) generated via `Db.create`.
3. **Relational links:** Explicit foreign keys with ref types (`type: 'ref', target: 'Customers'`).
4. **State enums:** Explicit allowed status values (e.g. `['Draft', 'Pending', 'Active', 'Archived']`).

---

## 6. Step 4: UI navigation & page mapping

Select visual patterns matching user workflows:

- **Operational Hub (Single-Page App):** Use `templates/frontend/Index.html` with client-side view routing (`App.html`).
- **Multi-Page App:** Use `templates/frontend/AppShell.html` with `KitPages.gs` role-governed routing.
- **In-Sheet Power Panel:** Use `templates/frontend/Sidebar.html` (300 px) or modal dialogs for container-bound speed.
- **Mobile Field Worker:** Responsive layout with 390 px mobile optimization and touch targets via `skills/gas-responsive-app-builder/SKILL.md`.

---

## 7. Step 5: Blueprint matching

Map the validated idea to the closest kit blueprint for rapid scaffolding:

| Idea type | Recommended blueprint | Scaffold command |
|---|---|---|
| Lead tracker, CRM, pipeline | `sales-crm` | `node tools/create-app.mjs --blueprint sales-crm --name "My CRM"` |
| Class, batch, appointment system | `coaching-classes` | `node tools/create-app.mjs --blueprint coaching-classes --name "Academy"` |
| Invoicing, billing, expenses | `quote-invoice-payment` | `node tools/create-app.mjs --blueprint quote-invoice-payment --name "Billing"` |
| Equipment, asset, stock tracker | `purchase-inventory` | `node tools/create-app.mjs --blueprint purchase-inventory --name "Stock"` |
| Custom unique domain | Base template | `skills/gas-project-scaffolding/SKILL.md` |

---

## 8. Step 6: AI execution prompt template

Generate an executable implementation prompt for coding agents:

```markdown
Build a Google Apps Script application for: [Brief Idea Summary]
- Blueprint: [Selected Blueprint or Custom]
- Role model: Admin, Staff, Customer
- Core Entities: [List Entities with primary fields]
- Integrations: [PDF, WhatsApp, Email, Drive CDN]
- Key workflows: [State machine steps]
- UI Surface: Responsive Web App (390 px mobile + 1366 px desktop)

Follow kit rules in AGENTS.md:
1. Pure V8 without top-level cross-file constants.
2. Batch I/O via Db.gs with short locks.
3. Client-safe values (no raw Date objects through google.script.run).
4. Run static and emulator tests before completion.
```
