---
name: gas-offline-sync-templates
description: Dual-storage offline-first Google Apps Script app templates: local browser storage mutation queues, connection status pills (Synced / Syncing / Not synced), 30-second background retry loops, conflict resolution via UUIDs, and safe batch flush to Google Sheets under LockService.
---

# Dual-Storage Offline-First App Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Concurrency: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Client calls: [recipes/06-client-server-calls.md](../../recipes/06-client-server-calls.md). Sharable templates: `skills/gas-sharable-app-templates/SKILL.md`.

Use this skill when building Google Apps Script web apps and sharable templates that must operate reliably regardless of network quality, intermittent mobile connectivity, or run in pure standalone browser mode before connecting to a spreadsheet.

---

## 1. The Dual-Storage Architecture

Business users logging expenses, tasks, attendance, or inspections on mobile devices frequently encounter flaky connections or temporary server dropouts. The dual-storage architecture ensures zero data loss:

```mermaid
flowchart TD
    User["User Action (Submit / Edit)"] --> UI["Client UI"]
    UI --> LocalStorage["Primary Store: Browser localStorage"]
    LocalStorage --> Pill["Update Sync Pill (Pending)"]
    
    Pill --> NetCheck{"Online & Connected?"}
    NetCheck -- "No" --> QueueWait["Retain in Mutation Queue<br/>(Retry every 30s)"]
    NetCheck -- "Yes" --> GasCall["google.script.run.api('sync.batch')"]
    
    GasCall --> Backend["Apps Script Backend (Code.gs)"]
    Backend --> Lock["LockService.getScriptLock()"]
    Lock --> Sheets["Google Sheets Database"]
    
    Sheets --> Ack["Return Synced UUIDs"]
    Ack --> Prune["Remove Acked IDs from localStorage"]
    Prune --> SyncedPill["Update Sync Pill (Synced)"]
```

### Storage Modes

| Mode | Where Data Lives | Good For |
|---|---|---|
| **Standalone Browser** | Browser `localStorage` | Instant trial, zero setup, single-device offline usage. |
| **Connected Apps Script** | `localStorage` + Google Sheets | Multi-device, team collaboration, permanent audit ledger. |

---

## 2. Client-Side Mutation Queue

Use the pre-built client engine in `templates/sharable-app-templates/core/OfflineQueue.html` or implement the standard pattern:

### Enqueueing Mutations

Every client mutation generates an immutable client-side UUID before attempting any network transport:

```javascript
// Submit handler
function handleExpenseSubmit(formData) {
  var mutationId = OfflineQueue.enqueue('expenses.create', {
    id: window.crypto.randomUUID ? window.crypto.randomUUID() : 'exp_' + Date.now(),
    date: formData.date,
    vendor: formData.vendor,
    amount: Number(formData.amount),
    category: formData.category,
    createdClientAt: new Date().toISOString()
  });

  showToast('Saved locally. Synchronizing...');
  renderOptimisticRecord(formData);
}
```

### Connection Status Indicator Pill

Always present a clear status pill in the top navigation bar. Status pills should reflect four states using words and icons, never color alone:

```html
<div id="syncPill" class="sync-pill" role="status" aria-live="polite">
  <span class="sync-indicator" aria-hidden="true">●</span>
  <span id="syncText" class="sync-label">Synced</span>
</div>

<script>
OfflineQueue.onStatusChange(function(state) {
  var pill = document.getElementById('syncPill');
  var text = document.getElementById('syncText');
  
  pill.className = 'sync-pill sync-pill-' + state.status;
  if (state.status === 'synced') {
    text.textContent = 'Synced';
  } else if (state.status === 'syncing') {
    text.textContent = 'Syncing...';
  } else if (state.status === 'pending') {
    text.textContent = state.pendingCount + ' not synced';
  } else if (state.status === 'offline') {
    text.textContent = 'Offline (' + state.pendingCount + ' saved)';
  }
});
</script>
```

---

## 3. Server-Side Batch Synchronization (`Code.gs`)

The backend must accept batches of mutations, acquire a `LockService` script lock, check for duplicate IDs, and apply records idempotently:

```javascript
/**
 * Idempotent batch mutation handler.
 * Called via google.script.run.api('sync.batch', { mutations: [...] })
 */
function handleSyncBatch_(payload) {
  var mutations = payload.mutations || [];
  if (mutations.length === 0) return { success: true, syncedIds: [] };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000); // 15 seconds wait budget
    var ss = appSheet_();
    var sheet = ss.getSheetByName('Expenses') || getOrCreateDataSheet_('Expenses');
    var existingIds = getExistingRecordIds_(sheet);
    var syncedIds = [];
    var rowsToAppend = [];

    mutations.forEach(function(mut) {
      var record = mut.payload;
      if (existingIds.indexOf(record.id) !== -1) {
        // Record already synced in a previous retry; acknowledge without duplicating
        syncedIds.push(mut.id);
        return;
      }

      if (mut.action === 'expenses.create') {
        rowsToAppend.push([
          record.id,
          record.date,
          record.vendor,
          record.amount,
          record.category,
          new Date()
        ]);
        existingIds.push(record.id);
        syncedIds.push(mut.id);
      }
    });

    if (rowsToAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, rowsToAppend[0].length)
        .setValues(rowsToAppend);
    }

    return { success: true, syncedIds: syncedIds };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    lock.releaseLock();
  }
}

function getExistingRecordIds_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  return values.map(function(r) { return String(r[0]); });
}
```

---

## 4. Conflict Resolution Rules

1. **Client Wins on First Creation**: Client-generated UUIDs ensure records are unique across all devices.
2. **Last Write Wins with Timestamp Check**: When updating existing records, carry `updatedClientAt`. If the sheet record has a newer `updatedAt`, refuse the overwrite or store the conflict in an audit tab.
3. **De-duplication**: Replays of network failures must never produce duplicate sheet rows. Verify the ID against column A before appending.

---

## 5. Standalone-to-Sheet Migration

When users start in standalone browser mode and later link or deploy a Google Sheet, provide a one-click migration prompt:

```javascript
function checkBrowserDataMigration() {
  var pending = OfflineQueue.getPending();
  if (pending.length > 0 && window.google && google.script) {
    if (confirm('You have ' + pending.length + ' records stored in this browser. Copy them to your Google Sheet now?')) {
      OfflineQueue.flush();
    }
  }
}
```

Always include a manual **"Download offline backup (.json)"** button under settings so users can export their un-synced data at any time.

