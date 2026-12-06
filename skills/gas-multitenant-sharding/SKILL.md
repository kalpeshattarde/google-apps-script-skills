---
name: gas-multitenant-sharding
description: Implements multi-tenant data architecture and spreadsheet sharding in Google Apps Script. Use when building multi-branch businesses, franchise management portals, isolated customer databases, or scaling beyond Google Sheets row limits.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` (from `skills/<name>/`).

# Multi-Tenant Data Architecture & Spreadsheet Sharding

This skill guides the design and implementation of multi-tenant architectures in Google Apps Script. It covers both single-sheet logical partitioning (row-level tenancy) and physical database-per-tenant sharding via `DbSharding.gs`, automated tenant spreadsheet provisioning from Drive templates, and centralized cross-tenant rollups.

---

## 1. When to use this skill

Activate this skill when:
- Building an app for a company with multiple independent branches, schools, clinics, or franchises where data must remain strictly isolated.
- Total system data volume exceeds 20,000–50,000 rows, risking Google Sheets calculation slowdowns.
- Clients require physical data separation for regulatory, GDPR, or contractual compliance.
- A central headquarters dashboard needs aggregated KPIs across dozens of independent client spreadsheets.

---

## 2. Architectural Comparison: Row-Level vs Sharded

| Metric | Pattern A: Row-Level Partitioning | Pattern B: Spreadsheet-per-Tenant Sharding |
|---|---|---|
| **Storage Structure** | 1 Master Spreadsheet with `tenantId` column | 1 Master Catalog + 1 Spreadsheet per Tenant |
| **Max Capacity** | Up to 10M cells / ~50k rows total | Effectively unlimited (each tenant gets 10M cells) |
| **Isolation Level** | Logical (enforced by software `where` queries) | Physical (enforced by Google Drive ACL permissions) |
| **Backup & Export** | Monolithic backup of all clients | 1-Click backup / export per client |
| **Cross-Tenant Rollups** | Instant (single `Db.query` grouping) | Scatter-gather query via `DbSharding.queryAll` |
| **Best For** | 1–50 small tenants (< 5,000 rows each) | Enterprise clients, franchises, multi-branch clinics |

---

## 3. Pattern A: Row-Level Logical Partitioning

For small-to-medium multi-tenant applications, add `tenantId` to all tables in `Schemas.gs` and enforce tenancy in `Auth.context()`:

```javascript
// DataAccessGuard.gs
const TenantDb = {
  /**
   * Queries records strictly scoped to the active caller's tenantId.
   */
  query: function(table, options) {
    const user = Auth.context();
    options = options || {};
    options.where = options.where || {};

    // Super Admin can inspect all tenants; others strictly locked to own tenantId
    if (user.role !== 'super_admin') {
      options.where.tenantId = user.tenantId;
    }

    return Db.query(table, options);
  },

  /**
   * Creates a record automatically stamped with the active tenantId.
   */
  create: function(table, data) {
    const user = Auth.context();
    data.tenantId = (user.role === 'super_admin' && data.tenantId) ? data.tenantId : user.tenantId;
    if (!data.tenantId) throw AppError('VALIDATION', 'Cannot create record: tenantId missing');

    return Db.create(table, data);
  }
};
```

---

## 4. Pattern B: Physical Spreadsheet Sharding with `DbSharding.gs`

In sharded mode, a central master catalog sheet (`_Shards`) stores the mapping of tenant IDs to their individual Google Spreadsheet IDs:

```javascript
// Schemas.gs (Shards registry)
const SHARD_SCHEMA = {
  Shards: {
    sheet: '_Shards',
    internal: true,
    key: 'tenantId',
    fields: {
      tenantId: { type: 'string', required: true, unique: true }, // e.g. "branch_mumbai_andheri"
      name: { type: 'string', required: true },
      spreadsheetId: { type: 'string', required: true },
      status: { type: 'string', default: 'ACTIVE' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  }
};
```

### Routing Requests to Tenant Shards:
```javascript
// ShardedRouter.gs
const ShardedDb = {
  /**
   * Executes database operations on the specific tenant's physical spreadsheet.
   */
  forTenant: function(tenantId) {
    const shard = Db.get('Shards', tenantId);
    if (!shard || shard.status !== 'ACTIVE') {
      throw AppError('NOT_FOUND', 'Active tenant shard not found: ' + tenantId);
    }

    // Connect in-memory Db context to target spreadsheet
    return {
      query: function(table, options) {
        return Db.withSpreadsheet_(shard.spreadsheetId, function() {
          return Db.query(table, options);
        });
      },
      create: function(table, data) {
        return Db.withSpreadsheet_(shard.spreadsheetId, function() {
          return Db.create(table, data);
        });
      },
      update: function(table, id, patch) {
        return Db.withSpreadsheet_(shard.spreadsheetId, function() {
          return Db.update(table, id, patch);
        });
      }
    };
  }
};
```

---

## 5. Automated Tenant Provisioning from Drive Template

When onboarding a new franchise or client, automatically clone the master template spreadsheet and register the shard:

```javascript
// TenantProvisioner.gs
function provisionNewTenant(tenantData) {
  const masterTemplateId = getSecret_('MASTER_SHEET_TEMPLATE_ID');
  const targetFolderId = getSecret_('TENANTS_DRIVE_FOLDER_ID');

  if (!masterTemplateId || !targetFolderId) {
    throw AppError('CONFIG', 'Provisioning configuration missing in Script Properties');
  }

  return Db.withLock_('provision-tenant', function() {
    // 1. Verify tenant does not already exist
    const existing = Db.get('Shards', tenantData.tenantId);
    if (existing) throw AppError('CONFLICT', 'Tenant ID already registered: ' + tenantData.tenantId);

    // 2. Clone master spreadsheet template
    const templateFile = DriveApp.getFileById(masterTemplateId);
    const targetFolder = DriveApp.getFolderById(targetFolderId);
    const fileName = tenantData.name + ' - Production Database';
    const newFile = templateFile.makeCopy(fileName, targetFolder);
    const newSpreadsheetId = newFile.getId();

    // 3. Register shard in master catalog
    const shard = Db.create('Shards', {
      tenantId: tenantData.tenantId,
      name: tenantData.name,
      spreadsheetId: newSpreadsheetId,
      status: 'ACTIVE'
    });

    // 4. Seed initial branch admin account in new shard
    Db.withSpreadsheet_(newSpreadsheetId, function() {
      Db.create('Users', {
        name: tenantData.adminName,
        email: tenantData.adminEmail,
        role: 'admin',
        status: 'ACTIVE'
      });
    });

    Log.info('shards', 'Provisioned tenant shard: ' + tenantData.tenantId + ' (' + newSpreadsheetId + ')');
    return { tenantId: tenantData.tenantId, spreadsheetId: newSpreadsheetId };
  });
}
```

---

## 6. Scatter-Gather Analytics Rollups Across Shards

To produce executive dashboards aggregating revenue across all branches:

```javascript
// CrossTenantAnalytics.gs
function aggregateRevenueAcrossAllShards() {
  const shards = Db.query('Shards', { where: { status: 'ACTIVE' } });
  let totalRevenue = 0;
  let totalPaidInvoices = 0;
  const branchBreakdown = [];

  shards.items.forEach(function(shard) {
    try {
      const stats = Db.withSpreadsheet_(shard.spreadsheetId, function() {
        const paid = Db.query('Payments', { where: { status: 'PAID' } });
        const sum = paid.items.reduce(function(acc, item) { return acc + Number(item.amount || 0); }, 0);
        return { count: paid.items.length, sum: sum };
      });

      totalRevenue += stats.sum;
      totalPaidInvoices += stats.count;
      branchBreakdown.push({
        branch: shard.name,
        revenue: stats.sum,
        invoices: stats.count
      });
    } catch (e) {
      Log.error('shards', 'Failed to roll up shard ' + shard.tenantId + ': ' + e.message);
    }
  });

  return {
    totalRevenue: totalRevenue,
    totalPaidInvoices: totalPaidInvoices,
    breakdown: branchBreakdown
  };
}
```

---

## 7. Checklist for Multi-Tenancy

- [ ] Choose between Row-Level Partitioning (< 20k rows) and Sharding (> 20k rows or strict isolation).
- [ ] Enforce `tenantId` filtering in all database calls to prevent cross-tenant data leakage.
- [ ] Automate new shard provisioning via Google Drive template cloning under lock.
- [ ] Use `Db.withSpreadsheet_` for safe contextual execution against specific tenant spreadsheets.
- [ ] Use scatter-gather batching for executive headquarters reporting.
