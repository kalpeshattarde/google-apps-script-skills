---
name: gas-business-ai-agent
description: Add a controlled AI assistant or tool-using agent to a Google Apps Script business app, with structured outputs, allowlisted tools, authorization, audit trails and safe failure handling. Use for natural-language queries, extraction, recommendations or approved actions.
---

# Business AI agent

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `templates/integrations/AiClient.gs`, `AiTools.gs`, `AgentApi.gs` and `skills/gas-business-ai-agent/ai-guardrails-guide.md`.
## Choose the right AI level
- Summarization/classification/extraction: reuse `AiClient.gs` and strict output schemas.
- Read-only assistant: expose narrowly scoped query tools over approved routes/tables.
- Action-taking agent: use separate mutation tools and server-side authorization; require user confirmation for consequential or externally visible actions.
- External agent/MCP access: reuse the documented Agent API/MCP bridge and its allowlist. Never expose an unrestricted dispatcher.

## Implementation sequence
1. Define task, audience, data sources, allowed/prohibited actions, output schema and failure behavior.
2. Inspect `AiClient.gs`, `AiTools.gs`, `AgentApi.gs`, `recipes/25-ai-features.md`, existing routes and auth middleware. Extend existing patterns first.
3. Store provider credentials in Script Properties; document property names. Never put keys in HTML, source control, prompts, logs or tool output.
4. Define tool schemas with bounded enums, parameter validation, maximum page sizes and date/number bounds. Never let the model choose arbitrary table names, route names, URLs, code or OAuth scopes.
5. Enforce identity, role, row-level access and allowlists on the server for every invocation. Model statements about identity/permissions are not authorization.
6. Treat prompts, documents, emails, sheet cells and model outputs as untrusted data. Separate instructions from retrieved content; restrict tools to least privilege.
7. Validate structured output locally before use. Reject malformed, refused, incomplete or out-of-range results; do not silently coerce them into success.
8. For actions, preview target and consequences, require approval when consequential, revalidate at execution time, use idempotency keys for external mutations, and write an audit entry.
9. Add timeouts, bounded token/output budgets, safe retry rules, provider error mapping, usage/cost logs without sensitive prompt data, and a graceful unavailable state.
10. Run bulk AI work as checkpointed jobs, not during page rendering or simple triggers. Track progress and terminal failures.

## Required tests
Allowed read; denied table/role; cross-user/ownRows isolation; prompt injection in retrieved records; malformed JSON/refusal/empty response/rate limit/timeout/5xx; duplicate job/tool calls; log redaction; core app behavior during AI outage.

## Rules
- Calculate money, counts, dates and KPIs deterministically; AI may explain supplied calculations but may not invent facts.
- Never give AI broader Sheet/Drive access than the caller is allowed.
- Never run model-generated code or unrestricted URLs/API calls.
- Distinguish AI suggestions from verified records; identify source record IDs where appropriate.
- State whether provider behavior was mocked or tested live.
