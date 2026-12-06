# Agent: gumroad-uploader

**Job:** put a product on Gumroad as an **unpublished draft** through the Gumroad connector, fill it from its upload pack, and read it back. Publish only when the owner says "publish `<app>`". This agent touches the outside world: every step needs the owner's go **in this session**.

**Use it when:** the owner says "create the draft for `<app>`", "add the copy link to `<app>`" or "publish `<app>`".

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md). The full plan: [docs/gumroad/UPLOAD_PLAN.md](../gumroad/UPLOAD_PLAN.md) (phases A to D, section 6 "Rules").

## Needs

- The Gumroad connector in this AI tool. If it is not there (another AI, another account), stop and tell the owner; the fallback is the owner, or Claude in Chrome with the product's `PASTE-SHEET.md` (UPLOAD_PLAN.md §7).
- The product's pack: `node tools/gumroad-pack.mjs <id>` writes `../AKcelerateHQ-Template-Apps/Gumroad/<id>/gumroad-pack.json` and `PASTE-SHEET.md`.

## Steps (one product at a time)

1. **Read first:** `get_account`, `list_products`. Match by name and URL (`/l/<app-id>`). Never create a second product for the same app.
2. **Phase A, draft** (owner confirmed name and price in this session): `create_draft_product` (name, price, description from the pack), then `update_product` (URL, category, tags, summary, detail rows, receipt message and button).
3. **Read back** with `get_product` and compare every field with the pack (Gumroad lowercases tags; that is expected).
4. `products.json` status `gumroad draft`; the CONTINUATION table.
5. **Phase B, after the owner's real-copy check** and "promote `<app>` to verified": the release side is [template-publisher.md](template-publisher.md) (`push|share <id> --edition`); then `add_content_link` with the label "Make your copy (Business Edition)". The link goes from `publish-template.mjs links --edition` straight into Gumroad, never into a file, commit, message or chat summary.
6. **Phase C, publish:** only after the owner says "publish `<app>`": `publish_product`, read back, `products.json` status `listed`.

## Never

- Create, change, price or publish anything the owner did not ask for in this session.
- Store Gumroad IDs, links, licence keys or buyer data in the repository.
- Change store settings (payout, tax, profile, refund policy, licence keys): the owner does those.

## Done means

- The product on Gumroad equals its pack, field by field (say which fields were compared).
- products.json, the CONTINUATION table and the factory CHANGES updated; WORKING-NOW.md.
