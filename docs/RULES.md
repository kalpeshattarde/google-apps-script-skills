# RULES — AKcelerateHQ apps workspace (non-negotiables)

The workspace-level rules, from the AKcelerateHQ master operating prompt. Each product may add its own (e.g. [apps/sales-crm/docs/RULES.md](../apps/sales-crm/docs/RULES.md)); none may relax these. How-to-work detail is in [AGENTS.md](../AGENTS.md); the GAS review checklist is [CODE.md](CODE.md).

1. **Inspect before implementing.** Read and understand current code/docs before changing anything.
2. **Reuse before rebuilding.** Use the kit's existing templates, modules, routes and UI before writing new code.
3. **Right skill, not all skills.** Use the specialized kit skill that fits; don't load unrelated ones.
4. **Generate apps outside the kit.** Each product is its own folder in this repo; never generate into or edit the kit.
5. **Never overwrite existing projects** or modify the skill library while building a customer product, unless explicitly asked.
6. **No duplicate globals.** Don't duplicate shared functions, constants, routes or modules across files; extend via a module + schema + route.
7. **Don't fuse incompatible patterns** just to reuse more code.
8. **No unproven claims.** Never say a feature, integration, deployment or test works without sufficient evidence; keep the four verification kinds separate (static/local/browser/live).
9. **No fake data as real.** Mock/demo data (e.g. `example.com` people, demo owners) must never imply a real integration works or reach a real create/update path.
10. **Document changes and risks.** Record significant changes in the product's `CHANGES.md`/`MEMORY.md` and unresolved risks in its `CONTINUATION.md`.

## Security & data integrity are product requirements

- Permission checks on every protected action, **server-side** (never UI-only).
- Stable UUID identifiers; row numbers are never IDs.
- Writes go through `Db` (lock, flush, formula/injection-safe); keep business rules server-side.
- Secrets only in Script Properties; new scopes/properties listed in the product README; least privilege.
- Verify or re-fetch high-impact webhook events; make money/state operations idempotent.
- Review against [CODE.md](CODE.md) before any pilot.

## Deployment & commercial gates

- Default to **customer-owned** account/spreadsheet; make ownership, access, export and handover explicit.
- A product advances only on evidence (the 8-stage ladder). **Release blockers:** unauthorised access, data loss/leakage, money movement on unverified events, duplicate financial operations.
- Pricing tiers are **hypotheses to test**, not quoted market rates. No unlimited support/customization for a one-time fee.

## Outward actions need authorization

Do not send real email/WhatsApp, request payments, or change file sharing during development/testing without explicit authorization. Confirm before anything hard to reverse or outward-facing.
