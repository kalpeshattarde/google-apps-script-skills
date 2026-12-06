# AKcelerateHQ Order Manager — product requirements (v0.1)

## Who it is for

Small online stores (D2C) in India first: fashion, jewellery, beauty, food, home decor. They sell through Instagram DMs, WhatsApp, their own website (Shopify/WooCommerce/Dukaan) and marketplaces, with 1–5 people handling orders.

**Evidence:**
- 5,545 of the 6,348 leads in the cold-email list are online stores; 1,698 are style & fashion.
- Instagram shopping, clothing and jewellery accounts in all three lead countries.
- The outreach playbook names the pain: "updating order statuses across messy sheets and chasing customer queries".

## The problems, in their words

1. "Orders are in four WhatsApp chats, the Instagram inbox and a notebook." → one list, every channel.
2. "COD orders come back: we pay shipping both ways." → no packing before a COD confirmation; RTO rate by channel and PIN code.
3. "We don't know what the courier still owes us." → COD remittance by courier, with the UTR.
4. "We sold something we don't have." → stock taken at packing, committed vs available, low-stock warnings.
5. "Customers keep asking where their order is." → one-tap WhatsApp status message with courier, AWB and tracking link.

## v0.1 scope (built 2026-11-12)

- Orders: channel, customer (saved by phone), address, PIN, items (product snapshot), shipping, discount, totals computed on the server, Prepaid (paid/unpaid) or COD.
- Status rules: New → Confirmed → Packed → Shipped → Delivered; Cancelled (before shipping); RTO (from Shipped); Returned (from Delivered).
- COD confirmation step with attempts counted; prepaid "mark paid".
- Stock: taken when packed (all items checked first), returned on cancel-after-packing, RTO and returns (optional for damaged goods); audited StockMovements.
- Shipping: courier (common Indian couriers suggested), AWB, https tracking link.
- COD remittance: owed by courier, all-or-nothing, with UTR and date.
- Dashboard and insights; a daily digest to editors and admins (in-app + e-mail, once a day).
- WhatsApp click-to-chat messages per status; the store name from Store settings.
- Roles: viewer (read), editor (run orders), admin (settings, sample data, users). Server-checked.
- Sample store data that cannot reach a real person.

## Not in v0.1 (deliberately)

| Not yet | Why | Path |
|---|---|---|
| Shopify / WooCommerce / marketplace import | Needs per-store credentials and webhooks (signed), or a CSV mapping | CSV import first (v0.2), then the kit's Shopify adapter as a paid setup |
| Courier API (Shiprocket, Delhivery) | Per-account API keys; label generation | Paid custom setup |
| WhatsApp sent automatically | Meta WABA + approved templates per message | Paid custom setup (kit WhatsApp adapter) |
| Partial shipments, exchanges | Rare at this size; complex stock rules | Cancel and re-create |
| Invoices | AKcelerateHQ Invoice Manager / Invoice Generator exist | Link from the order (v0.3) |
| Multiple currencies | One store, one currency | Store settings currency |

## Success measures for a pilot

- The store stops using its WhatsApp-chat order list within a week.
- Every COD order gets a confirmation attempt before packing.
- The owner can say what each courier owes, from the app.
- RTO rate by channel and PIN is checked weekly.
