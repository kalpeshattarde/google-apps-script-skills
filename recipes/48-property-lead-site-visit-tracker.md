# 48 · Property site-visit scheduling, buyer lead pipeline, and token deposits

**Problem.** Real estate agencies, property builders, and independent brokers lose high-ticket sales opportunities due to untracked buyer inquiries, conflicting site-visit schedules, and disorganized property unit inventories. Crucially, during sales launches, simultaneous sales agents risk accepting earnest token deposits for the same apartment, causing legal conflicts and buyer fallout.

**Recommended solution.** Implement a property CRM and site-visit scheduling architecture inside Google Apps Script:

- `PropertyService.gs`: Handles broker sales commissions, remaining purchase balances, and stage progression validation (`New Inquiry` → `Site Visit Scheduled` → `Visit Completed` → `Token Received` → `Sale Closed` / `Lost`).
- `Properties Inventory`: Manages tower/unit availability with instant status tracking (`Available`, `Tokened`, `Sold`).
- `Anti-Double-Token Lock`: Atomic token registration wrapped in `LockService.getScriptLock(10000)` with in-lock unit availability re-verification.
- `Site-Visit Coordination`: Schedules prospective buyer tours, linking buyers with assigned agents and target property units.

**Prerequisites.** An app project created with `create-app --blueprint services` or standalone Google Sheet.

---

## 1. Real Estate Schema Design

Add the following entities to `Schemas.gs` or the bound spreadsheet:

```javascript
const PROPERTY_TABLES = {
  Properties: {
    name: 'Properties',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'title', type: 'string', required: true },
      { name: 'type', type: 'string', required: true }, // 1BHK, 2BHK, 3BHK, Villa
      { name: 'pricePaise', type: 'number', required: true },
      { name: 'carpetAreaSqFt', type: 'number', required: true },
      { name: 'towerUnit', type: 'string', required: true },
      { name: 'status', type: 'string', default: 'Available' } // Available, Tokened, Sold
    ]
  },
  Leads: {
    name: 'Leads',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'phone', type: 'string', required: true },
      { name: 'email', type: 'email' },
      { name: 'budgetPaise', type: 'number', default: 0 },
      { name: 'preferredType', type: 'string' },
      { name: 'stage', type: 'string', default: 'New Inquiry' },
      { name: 'assignedAgent', type: 'string' }
    ]
  },
  SiteVisits: {
    name: 'SiteVisits',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'leadId', type: 'ref', table: 'Leads', required: true },
      { name: 'propertyId', type: 'ref', table: 'Properties', required: true },
      { name: 'scheduledDate', type: 'date', required: true },
      { name: 'timeSlot', type: 'string', required: true },
      { name: 'agentName', type: 'string', required: true },
      { name: 'status', type: 'string', default: 'Scheduled' }, // Scheduled, Completed, No-Show
      { name: 'feedback', type: 'string' }
    ]
  },
  Tokens: {
    name: 'Tokens',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'leadId', type: 'ref', table: 'Leads', required: true },
      { name: 'propertyId', type: 'ref', table: 'Properties', required: true },
      { name: 'tokenAmountPaise', type: 'number', required: true },
      { name: 'paymentMode', type: 'string', default: 'Bank Transfer' },
      { name: 'tokenDate', type: 'date', required: true },
      { name: 'brokerCommissionPaise', type: 'number', default: 0 }
    ]
  }
};
```

---

## 2. Broker Commission & Balance Math

Commissions and earnest deposits are computed with integer subunit arithmetic:

```javascript
// Broker commission: (Price * Rate%)
function calculateCommission(pricePaise, ratePercent) {
  return Math.round((pricePaise * ratePercent) / 100);
}

// Remaining purchase balance payable by buyer:
function calculateRemainingBalance(pricePaise, tokenPaise) {
  return Math.max(0, pricePaise - tokenPaise);
}
```

---

## 3. Concurrency-Safe Token Booking

To guarantee that multiple agents cannot accept tokens for the same apartment unit:

```javascript
function lockUnitWithToken(propertyId, leadId, tokenAmount) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    // Re-verify unit availability INSIDE the lock
    const currentStatus = getPropertyStatus(propertyId);
    if (currentStatus !== 'Available') {
      throw new Error('This property unit is already reserved or sold.');
    }

    // Atomically transition unit to 'Tokened'
    setPropertyStatus(propertyId, 'Tokened');
    recordTokenTransaction(propertyId, leadId, tokenAmount);

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}
```
