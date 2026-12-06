# AKcelerateHQ Order Manager — durable facts

- Orders and OrderEvents are **internal** tables: `records.*` answers "Unknown table." for them, so every change goes through `orders.*` routes. Keep it that way: numbers, totals, stock and history depend on it.
- **Stock moves at packing,** not at order creation. Committed = items in New/Confirmed orders. Cancel-after-packing, RTO and returns restock unless `restock: false`.
- `Db.withLock_` is re-entrant, so `OrdersModule` calls `InventoryModule.adjust_` inside its own lock. Multi-item packing checks all items before changing any.
- **The store name** is `SETTING_BUSINESS_NAME` (Store settings). `APP.BRAND.COMPANY_NAME` stays `''` in the template, or every copy's WhatsApp messages would carry our name.
- **Sample phones** use +91 55… (no Indian mobile starts with 5), so a click-to-chat link from sample data never reaches a real person.
- **The daily digest** reuses the shared `followup` notification event (in-app + e-mail): shared Notifications.gs has a fixed event list. `ORDERS_DIGEST_ON` (Script Property) makes it once per day.
- `ordersDailyDigest` is a global (trigger handler) like Sales CRM's `leadFollowupReminders`. A visitor could only send the day's digest early (once, to the store's own team); it returns no data.
- **Escaping regexes:** an Index.html edit made through `node -e` once turned `/\D/` into `/D/`. Edit regex code with a file tool and re-read it.
