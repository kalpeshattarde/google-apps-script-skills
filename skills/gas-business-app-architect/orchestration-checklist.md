# Business Application Orchestration Checklist

Use this checklist when orchestrating a complete business application from a user request (e.g., "Build a membership management application with member registration, renewals, a dashboard, scheduled reports, and an AI assistant").

---

## 1. Requirement Discovery & Gap Analysis

Before writing code, answer these ten structural questions. If any are missing, propose safe defaults:

| Dimension | Question to Resolve | Recommended Kit Default |
|---|---|---|
| **Audience** | Who uses the app? Staff only, external customers, or both? | Both (`auth: 'both'`) |
| **Identity** | Google Workspace account or username/password? | Google for staff, App Accounts for members |
| **Entities** | What are the core business records and statuses? | `Members`, `Payments`, `ReportSchedules` |
| **Volumes** | Expected active rows per year? | < 25,000 rows (within single Sheet capacity) |
| **Concurrency** | Peak simultaneous users? | < 30 concurrent users |
| **Automations** | What happens on a schedule or event? | Daily overdue check, hourly report runner |
| **Notifications** | Email, WhatsApp, or in-app alerts? | In-app alerts + transactional email |
| **Reports** | Who receives reports and at what cadence? | Management weekly summary + PDF exports |
| **AI Needs** | Natural language queries, OCR, or action dispatch? | Governed read-only querying + confirmed actions |
| **Branding** | App name, logo, company name, primary color, locale? | Customizable in `Settings → Branding` |

---

## 2. Blueprint & Specialist Skill Mapping

Select the base blueprint and coordinate specialist skills:

```
User Request: "Membership application with registration, renewals, dashboard, reports, AI assistant"
│
├── Base Blueprint: membership (tools/lib/blueprints.mjs)
│   ├── Pages: Dashboard, Customers (Members), Register, Payments, Reports, AiCopilot, Users, Settings, Logs
│   └── Integrations: Messaging, AiTools
│
├── Specialist Skills:
│   ├── gas-business-data-modeling ──► Design Members schema, unique constraints, renewalDate
│   ├── gas-responsive-app-builder  ──► Verify 320px–1920px viewports, form layout, mobile navigation
│   ├── gas-business-workflow-engine► Status transitions (Pending → Active → Expired), renewal reminders
│   ├── gas-automated-reporting     ──► Deterministic KPI calculation, weekly scheduled reports, PDF export
│   ├── gas-business-ai-agent       ──► Allowlisted AGENT_TABLES, input sanitization, mutation confirmation
│   └── gas-production-readiness    ──► 5-gate release audit, security scan, deployment rehearsal
```

---

## 3. Data Model & Validation Design

1. Define UUID primary keys (`id: { type: 'id' }`). Never use sheet row numbers as IDs.
2. Mark unique business identifiers (e.g. `memberNumber: { type: 'string', required: true, unique: true }`).
3. Define strict lifecycle status enums:
   - `Members.status`: `['Active', 'Pending', 'Grace Period', 'Expired', 'Cancelled']`
   - `Payments.status`: `['Paid', 'Due', 'Overdue', 'Refunded']`
4. Enforce currency and date formats explicitly:
   - Store amounts as numbers; format with `Branding.currency`.
   - Store dates as `yyyy-MM-dd` strings or ISO timestamps; parse with `parseDateInput_`.
5. Guard against formula injection on text fields (`sanitizeCellValue_` via `Validate.gs`).

---

## 4. Generation & Code Assembly

Run the generator in dry-run mode first, verify files, then write:

```bash
# 1. Preview planned files, tables, scopes, and properties:
node tools/create-app.mjs --blueprint membership --name "MemberFlow" --company "Wellness Club" --dry-run

# 2. Generate the project:
node tools/create-app.mjs --blueprint membership --name "MemberFlow" --company "Wellness Club" --out ../memberflow-app

# 3. Enter project and run generated test suite:
cd ../memberflow-app && node tests/app.test.mjs
```

---

## 5. Workflow & Scheduled Job Implementation

1. **State Transitions**: Implement server-side transition checks in module routes:
   - `members.activate`: verifies status is `Pending`, sets `status = 'Active'`, sets `joinedDate = today`.
   - `members.renew`: verifies member exists, extends `renewalDate`, creates corresponding `Payments` record.
2. **Background Jobs (`Jobs.gs`)**:
   - Register idempotent job types in `APP_JOB_HANDLERS`.
   - Check time budget with `Jobs.nearDeadline_()`; save cursor checkpoint before 6-minute cutoff.
3. **Triggers (`Triggers.gs`)**:
   - Install hourly scheduled report runner (`runScheduledReports`).
   - Install daily overdue payment and renewal reminder check (`markOverduePayments`).

---

## 6. Governed AI Assistant Setup

1. Restrict AI access to allowlisted tables only in `AGENT_TABLES` (`templates/integrations/AgentApi.gs`):
   ```javascript
   const AGENT_TABLES = {
     Members: { read: true, write: false },
     Payments: { read: true, write: false }
   };
   ```
2. Any mutation proposed by AI (e.g., updating a member status or recording a payment) must:
   - Be returned as a proposed tool call with visible parameters.
   - Require explicit human click/confirmation in the UI before calling `ai.executeTool`.
   - Re-validate the caller's server-side session and permissions at execution time.
3. Graceful degradation: When `ANTHROPIC_API_KEY` or Vertex AI is unconfigured, return a clear `CONFIG` error; never fabricate hallucinated responses.

---

## 7. Production Readiness Gating

Execute the five readiness gates before production hand-off:
1. `node tools/security-scan.mjs --check`: Verify no hardcoded secrets or XSS risks.
2. `node tools/gas-local.mjs serve`: Rehearse web app execution, sign-in, and triggers locally.
3. Multi-viewport check: Test 320px mobile up to 1920px desktop.
4. Verify least-privilege OAuth scopes in `src/appsscript.json`.
5. Document all required Script Properties and setup steps in project `README.md`.

