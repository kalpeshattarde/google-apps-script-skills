# Agency Client & Retainer Manager — v0.1 requirements

For a small agency's staff managing monthly posts, reels and ads for retainer clients. Backlog evidence and keyword RETAINER come from `deployment/templates/catalog.json`. This is template-program app #12; no sales or time-saving results are claimed before a pilot.

## Included workflow

1. Create clients with a monthly fee, included posts/reels/ads, owner, contract start and renewal date. Admins alone assign the optional client approval email. Staff viewer/editor/admin permissions are checked on the server.
2. Start a client month: snapshot fee and scope, generate included work exactly once. A retry repairs missing generated slots; later retainer changes do not rewrite an earlier month.
3. Plan → In progress → Awaiting approval → Approved → Delivered. Changes requested can be revised/resubmitted; a version number prevents stale decisions. Submitted or approved content is locked against edits. Cancellation releases an included slot.
4. Record client feedback with evidence, or let the client's authenticated customer account review only its own submitted work. The portal response excludes internal records and staff-only fields. A real client sign-in model must be proved before using the portal externally.
5. Propose additional work with quantity and unit rate. Approved overages supply extra work allowances; the server blocks unapproved extra units. Record decisions and their source.
6. Prepare one numbered monthly billing draft for the snapshotted fee and approved overages. Resolve all proposed overages before issuing. Issuing freezes the statement and marks included overages billed; retries repair markers. Additional proposals require another open month after issuing.
7. Record manual receipts with reference/amount deduplication and overpayment protection. Retry rebuilds the paid balance from receipt history. No money is collected or externally verified.
8. Review renewals, overdue work, approvals and outstanding balances. An optional private daily trigger sends staff a bounded, per-recipient daily digest; no automatic client email or WhatsApp.

## Delivery and limits

- Self-contained Code.gs + Index.html + appsscript.json; framework sections synced from shared/kit/core; no kit edits.
- Server-paginated staff work, client, overage and billing lists; the client picker and renewal summary cover the first 100 clients/items. Suitable for a small office; larger-data selection/reporting needs further work.
- At most 100 included deliverables and 100 overage proposals per client month. One currency, whole-month fees, no tax calculation, credit notes, proration or automatic invoice/email delivery. Billing statements are not tax invoices; review them in the existing invoicing/accounting system.
- The optional customer portal is code-tested with synthetic identities. Gmail-owned execute-as-owner deployments may hide visitor emails; do not expose it without verified identity. The bound Sheet dialog remains the primary staff surface.
- Sample seeding only in an empty office, under a Db lock. All names/contacts are synthetic; sample links use example.com. No data is written into the template original beyond its setup instructions.
- No real email, sharing or deployment during local construction. Preview publication requires separate approval; promotion requires a successful real copied Sheet.

## Acceptance evidence

Local workflow/security/retry tests, actual UI in headless Chrome at desktop and phone widths in light/dark, rebuilt local preview, manifest/workflow registration, root validation and full test suite. Content and screenshots live outside the code repository. Live auth, external client review, triggers, quotas, receipt reconciliation and email arrival remain unverified until a real-copy pilot.
