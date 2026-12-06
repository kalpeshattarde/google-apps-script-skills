# AKcelerateHQ Marketing Planner — Continuation / Hand-off

**Status: CORE BUILT — PROTOTYPE ONLY.** `crm` base (Tasks board + Customers) + `src/Code.gs` (section `Content.gs`) (content pipeline Idea→Published + a leads-by-source rollup) — 17/17 tests (2026-11-07). **Do not sell this as a standalone product** — the valuable parts of a marketing tool (cross-platform publishing, ad attribution) are things this stack can't do honestly; see the spec. Spec/PRD: [../../../docs/specs/06-marketing-campaign.md](../../../docs/specs/06-marketing-campaign.md). Governance: factory [RULES](../../../docs/RULES.md) / [AGENTS](../../../AGENTS.md) / [CODE](../../../docs/CODE.md).

## Resume prompt

```text
Work on AKcelerateHQ Marketing Planner (Marketing & Campaign Tracker — PROTOTYPE) in apps/marketing-planner.
Read docs/CONTINUATION.md + the spec docs/specs/06-marketing-campaign.md. Kit read-only.
Verify: node --test "tests/*.test.mjs" (expect 17/17). Keep it a prototype unless a sharper wedge is found.
```

## Current state (2026-11-15; 18/18 tests pass)

| | |
|---|---|
| Built | Strict 2-file architecture: `Code.gs` (`content.list` by status, `content.setStatus` Idea/Draft/Approved/Published, `leads.bySource` tally over Customers.source, `content.whatsapp` deliverable briefs, review requests & campaign briefings) and 100% standalone single-file `Index.html` SPA (Content pipeline with 1-click WhatsApp modals, campaigns with WhatsApp sharing, lead sources tally, and contacts). |
| Reused | `Customers` (source), `Tasks` (content board) |
| Local tests | **18/18 pass** (2026-11-15; logic on fakes + headless-browser tests) |
| Security | 2026-11-07: set-up functions refuse web-app visitors ([Sales CRM review](../../sales-crm/docs/SECURITY-REVIEW.md), item C; see CHANGES.md) |
| Live | not run |

## To perfect (only if a real wedge appears — otherwise leave as prototype)

- A content-approval step (reuse the kit `approvals`/`requests.*` pattern).
- A calendar view of planned content.
- Bundle `leads.bySource` into AKcelerateHQ Sales CRM instead of shipping AKcelerateHQ Marketing Planner standalone.

**Hard limits (not just v1):** no posting to social platforms, no paid-ad management, no pixel/UTM attribution. If a buyer needs those, the honest answer is AKcelerateHQ Sales CRM's source field + an export to their real ad tools.

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs marketing-planner` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
