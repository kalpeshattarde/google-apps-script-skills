# Gumroad listing (draft): AKcelerateHQ Inventory & Purchase Order Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.5.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.5.0 fixed purchase orders, reordering and stock counts first (purchase order numbers could collide with existing records when script properties were reset, hardcoded AKcelerateHQ brand was in messages and config, blank supplier phone numbers caused WhatsApp drafting to crash, discontinued products were reordered in auto-drafting and reorder lists, supplier summary included cancelled purchase orders in totals, purchase orders could not be cancelled by editors, fractional quantities were accepted, and sample data could overwrite existing records): the published free template is still v0.4.0, so push v0.5.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs inventory-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/inventory-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push inventory-manager --edition`, then `share inventory-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour (re-render them from v0.5.0's preview). Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Inventory & Purchase Order Manager for Google Sheets

**Summary:** Stockouts at dispatch, manual purchase orders, and stock counts that never match. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
A stockout discovered right when packing an order, purchase orders tracked on scraps of paper, and stock counts that never match what is on the shelf. This app runs a retail store, wholesale distributor or warehouse's products, stock movements, purchase orders and suppliers in one Google Sheet that you own.

### What it does

- **Product catalog with safety thresholds:** track every SKU with its product name, category, unit price, stock on-hand and reorder level. The app checks SKU format (A to Z, numbers and hyphens) and calculates live inventory stock value for each line and across categories. Discontinue products when retired without losing history.
- **Sequential purchase orders:** raise purchase orders with sequential numbers (PO-00001) for any product and supplier. Track order quantities, received quantities and order status across Open, Partial, Received and Cancelled.
- **Stock receiving with inventory updates:** log incoming deliveries against open purchase orders. Receiving stock automatically increments product inventory through a lock-safe update and marks the purchase order Partial or Received.
- **Audit-ready stock adjustments and stocktakes:** conduct physical inventory stocktakes with audit categorisation (Audit Count, Damaged, Shrinkage, Found Stock, Reconciliation) and notes. Every manual adjustment and PO receipt logs to an append-only movements log with the previous count, new count, reason, timestamp and staff email.
- **Automated reordering and supplier performance:** see every low-stock item below its reorder point in one click, or automatically generate draft purchase orders for all depleted items. View supplier fulfillment rates, total units ordered, received quantities and open orders.
- **WhatsApp messages written for you:** draft a purchase order to your supplier, a delivery status follow-up, a goods inward receiving receipt, or an urgent restock request, signed with your business name. You check the message and press send.
- **Works for you every morning.** Two automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: low-stock alerts for products at or below their reorder level (daily, 9 AM) and open purchase orders raised a week ago or more that need chasing (Mondays, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own store or warehouse; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙ Business Settings** and enter your business name (it signs your WhatsApp messages); then add your suppliers and products, and raise your first purchase order or record an inventory count.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it connect directly to barcode scanners, POS, or e-commerce platforms?**
No. It runs in Google Sheets. You can type SKUs or use standard USB or Bluetooth barcode scanners that act as keyboard input. It does not integrate with external storefronts or ERP systems.

**Does it track cost prices or profit margins?**
No. Each product records a unit selling price to calculate inventory stock valuation. It does not track purchase cost accounting (FIFO or LIFO) or profit margins.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my staff use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person under Settings with a role: viewer, editor (raises POs, receives goods, adjusts stock) or admin. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your business after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, inventory manager, purchase orders, stock tracking, warehouse, stocktake, reorder alert, small business, inventory tracker
