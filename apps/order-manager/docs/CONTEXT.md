# AKcelerateHQ Order Manager — context

- **What:** order operations for online stores (D2C): every channel in one list, COD confirmation, packing (stock), shipping (courier/AWB), delivery, RTO and returns, COD remittance, insights, daily digest.
- **Why this app first among the new template apps:** 87% of the leads in the cold-email list are online stores (counts in `../AKcelerateHQ-Template-Apps/00 Niche Research/LEAD-NICHES.md`, outside the repository).
- **How it is distributed:** a free copyable template (lead magnet, keyword `ORDERS`/`COD`/`RTO`), plus paid setups: Shopify/WooCommerce import, courier API, WhatsApp API, team setup.
- **Architecture:**
  - kit blueprint `inventory`, consolidated to `src/Code.gs` + `src/Index.html`;
  - framework from `shared/kit/core/`;
  - product module `Orders.gs`;
  - bound to the Sheet holding its data.
- **Related apps:** AKcelerateHQ Inventory Manager (purchasing side: suppliers, POs, receiving); AKcelerateHQ Invoice Manager (invoices).
