# AKcelerateHQ Agency Client & Retainer Manager

Monthly retainer scope, versioned creative approvals, overages, renewals, billing drafts and manual receipts for marketing, social media, and creative agencies, in the agency's own Google Sheet.

Built for agencies and consultants managing monthly deliverables (posts, reels, ad creatives) for clients on retainer contracts. Product requirements: [docs/PRD.md](docs/PRD.md). State and next steps: [docs/CONTINUATION.md](docs/CONTINUATION.md).

## What it does

| Screen | What you do there |
|---|---|
| Monthly work | Kanban board of all deliverables for the selected month (Planned → In progress → Awaiting approval → Changes requested → Approved → Delivered). Filter by stage or client. |
| Clients & retainers | Client directory with agreed monthly fees, included deliverables (posts, reels, ads), contract start and renewal dates, account owners, and optional customer portal approval emails. |
| Scope & overages | Propose additional work outside agreed scope with unit rates and quantities. Record client approval before extra work can be scheduled. |
| Monthly billing | One monthly statement per client combining the snapshotted retainer fee and approved overages. Mark issued to freeze scope and record manual receipts with reference deduplication. |
| Renewals | Retainers expiring within 30 days. Record agreed renewal dates and adjusted monthly fees for future months. |
| Client review portal | Optional customer view where authenticated client contacts review only their own submitted creative assets and approve or request revisions. |
| Office settings | Agency name, branding, sample agency seeding for empty workspaces, and team access management (`_Users`). |

## Server rules enforced

- Retainer fees and included deliverable quotas are snapshotted at the start of each month; future contract edits do not alter historical or active periods.
- Submitting or approving a creative locks its title, brief, and asset review URL; revisions require incrementing the version number.
- Extra work cannot be scheduled without an approved overage proposal.
- Billing statements require all proposed overages to be decided before issuing; issuing locks the statement.
- Receipts cannot exceed the statement balance and are deduplicated by reference and amount.

## Permissions (OAuth scopes)

From `src/appsscript.json`:
- `https://www.googleapis.com/auth/spreadsheets.currentonly` (only this Sheet)
- `https://www.googleapis.com/auth/script.container.ui` (spreadsheet menu and dialog)
- `https://www.googleapis.com/auth/script.scriptapp` (triggers for daily staff digest)
- `https://www.googleapis.com/auth/script.send_mail` (digest email to staff)
- `https://www.googleapis.com/auth/userinfo.email` (user identification)

## Setup and local preview

1. Open `apps/agency-client-manager/localindex.html` in any browser to preview the app locally with full functionality and sample data.
2. Run automated tests:
   ```bash
   node --test "apps/agency-client-manager/tests/*.test.mjs"
   ```
3. To deploy to Google Apps Script, bind to a new spreadsheet via clasp and run `setupDatabase()` from the spreadsheet menu.
