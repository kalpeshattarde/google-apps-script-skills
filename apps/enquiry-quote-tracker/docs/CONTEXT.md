# AKcelerateHQ Enquiry & Quote Tracker — context

- **What:** buyer enquiries → first reply (timed) → follow-ups → GST quotations (revisions, printable) → won/lost with reasons, plus insights by source.
- **Why:** the biggest B2B pool in our lead data is IndiaMART sellers and "business & industrial" companies. Backlog #1 of the template program (`deployment/templates/catalog.json`).
- **Distribution:** a free copyable template (keyword `ENQUIRY`), plus paid setups: IndiaMART/TradeIndia API pull, WhatsApp API, e-mailing quotations, invoicing link, team setup.
- **Architecture:** kit blueprint `crm` (scoped pages), consolidated to `src/Code.gs` + `src/Index.html`; framework from `shared/kit/core/`; product module `Enquiries.gs`; bound to the Sheet that holds its data.
- **Related apps:** AKcelerateHQ Sales CRM (general deals pipeline), Invoice Manager (invoices after a win), Inventory Manager (stock).
