---
name: gas-codebase-mental-model
description: Generates visual mental models, architectural topology diagrams, and entity knowledge graphs for Google Apps Script codebases. Use when exploring an unfamiliar project, onboarding to legacy code, auditing multi-file apps, or visualizing sheet-to-server-to-client flows.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` (from `skills/<name>/`).

# Codebase Mental Model & Knowledge Graph Architect

Build a source map of an Apps Script project: Markdown/Mermaid, graph JSON, and a self-contained interactive HTML dashboard. The workflow draws inspiration from Understand-Anything and REA. Treat the result as a starting point for source review, not a runtime trace or security audit.

---

## 1. When to use this skill

Activate this skill when:
- You inherit an unfamiliar Google Apps Script project with 5–50+ files or a single massive `Code.gs`.
- You need to map which sheet tabs are read/written, which server routes exist, and which external APIs are called.
- You need an executive architecture diagram (Mermaid `flowchart TD`) for documentation or client handovers.
- You want review candidates for lock coverage and entry points before refactoring.

---

## 2. Automated Extraction with `tools/understand-project.mjs`

Run the analysis CLI from the kit root:

```bash
# Print formatted Markdown mental model to console
node tools/understand-project.mjs <project-path>

# Save output to a markdown file
node tools/understand-project.mjs <project-path> --out MENTAL-MODEL.md

# Save a graph and an offline dashboard together (use an existing output folder)
node tools/understand-project.mjs <project-path> --json ../graph.json --html ../dashboard.html

# Compare the current source with an earlier graph
node tools/understand-project.mjs <project-path> --compare ../graph.json

# Print graph JSON to stdout; skip additional project-relative path fragments
node tools/understand-project.mjs <project-path> --json --exclude vendor,fixtures

# Output Mermaid diagram only
node tools/understand-project.mjs <project-path> --mermaid
```

**Kit convention (2026-11-12):** the scanner reads `.gs`, `.js`, `.html`, and `.json`; it skips hidden directories, `dist/`, `node_modules/`, `localindex.html`, and files over 1.5 MB. Store outputs outside the scanned project so later scans do not analyze earlier reports.

It recognizes literal table names in `Db.*`, `getSheetByName`, `ensureSheet_`, and kit schema/module declarations; literal route declarations/calls; conventionally formatted functions and modules; page includes and `google.script.run` chains; property keys; URL hostnames; trigger specifications and job registries. `// MODULE: Name.gs` sections become virtual files, preserving source line numbers and any preamble.

| Output | How to use it |
|---|---|
| Markdown / Mermaid | Review tables, routes, callers, properties and hotspots. Mermaid limits each layer to 14 nodes and draws only observed relationships between shown nodes. |
| JSON | `{project, nodes, edges, layers, tour}`. Nodes have `id`, `type`, `name`, `filePath`, `line`, `summary`, `layer`, `tags`; unknown locations are null. Edges have `source`, `target`, `type`. Layers: UI, API, Service, Data, Integration, Automation, plus file containers. |
| HTML | Open locally. Search highlights nodes; layer switches hide them; click or press Enter on a node for source location and neighbours. Start tour walks the layers. No server or CDN is needed. |
| Comparison | Added/removed/changed nodes and edges, including role changes. Distinguishes current calls to a missing route declaration from former dependents of a removed node. |

**Limits:** this is heuristic text extraction, not a JavaScript parser. Comments, regex literals, computed names, aliases and unfamiliar formatting may cause missed or extra matches. Duplicate symbols or same-basename pages in a multi-project tree can merge; scan each app separately. A lock marker does not prove acquisition or coverage. Absence of an auth marker does not establish public access. Trigger specifications do not establish installed state. Read the relevant source before proposing a fix. Outputs include names, source paths and summaries; review before sharing. The tool does not execute the project or retrieve property values.

---

## 3. The 6-Dimension Mental Model Framework

When producing a comprehensive mental model report, organize findings into six core dimensions:

### Dimension 1: Executive Purpose & Value Proposition
- What business outcome does this script produce? (e.g. "Automates cold email sequencing with quote-stripping reply classification and Hostinger SMTP delivery").
- Who is the intended actor? (Internal staff, public visitors, automated triggers).

### Dimension 2: Architecture Topology Diagram
Use the generated topology, then add manually verified flows as needed. The diagram below illustrates a possible structure; it is not evidence about the scanned project:
- `ClientUI`: HtmlService dialogs, Web App pages, Google Sheets menu actions.
- `ServerAPI`: `api()` router, `doGet`/`doPost`, public global functions.
- `Storage`: Google Sheet tabs acting as relational data stores.
- `Integrations`: External SaaS APIs (Razorpay, WhatsApp, Hostinger, OpenAI).

```mermaid
flowchart TD
  subgraph ClientUI["Client Interface (HtmlService / Sheets)"]
    UI_0["Index.html"]
    UI_1["Sidebar.html"]
  end
  subgraph ServerAPI["Apps Script Server Logic"]
    ROUTER["api() Action Router"]
    TRG_0["Trigger: hourlySync()"]
  end
  subgraph Storage["Google Sheets Data Stores"]
    DB_0[("Customers")]
    DB_1[("Invoices")]
  end
  subgraph External["Third-Party APIs"]
    EXT_0["api.razorpay.com"]
  end

  UI_0 -.->|gasRun| ROUTER
  ROUTER --> Storage
  TRG_0 --> Storage
  ROUTER -.-> External
```

### Dimension 3: Entity Lifecycles & State Transitions
Read the handlers to establish actual state transitions; the scanner does not infer lifecycles. Illustrative example:
```mermaid
stateDiagram-v2
  [*] --> LEAD: Intake form / webhook
  LEAD --> CONTACTED: Email Step 1 sent
  CONTACTED --> POSITIVE_REPLY: Reply classified POSITIVE
  CONTACTED --> SUPPRESSED: Unsubscribe keyword detected
  POSITIVE_REPLY --> DEAL_WON: Quote converted to Invoice
  DEAL_WON --> [*]
```

### Dimension 4: Critical Invariants & Gotchas
- **Execution budget**: Review loops and external requests with `gas-performance-quotas`.
- **Concurrency**: Follow callers and helpers to establish lock acquisition, coverage and release. A lock reference alone is insufficient.
- **Deployment access**: Use `gas-web-app-access` when the task includes diagnosing access failures.

### Dimension 5: Secrets & Permissions Matrix
List detected property names and declared manifest scopes. Inspect computed keys and service use before calling that list complete; do not include secret values.

### Dimension 6: Recommended Next Steps & Kit Handoff
Route confirmed findings to existing skills: `gas-performance-quotas` and recipe 09 (`recipes/09-locks-concurrency.md`) for concurrency, `gas-business-data-modeling` for schema work, `gas-auth-security` for access checks, or `gas-user-accounts` when password sign-in is requested.

---

## 4. Checklist for Codebase Exploration

- [ ] Run `node tools/understand-project.mjs <dir> --out MENTAL-MODEL.md`.
- [ ] Generate JSON and HTML; inspect a page → route → handler → table path where present.
- [ ] Compare detected facts with source declarations; record omissions and uncertain relationships.
- [ ] Review lock and authorization candidates in their callers before proposing changes.
- [ ] Use `--compare` after changes and review any orphaned page calls.
- [ ] Record source-derived trigger specifications separately from installed state.
