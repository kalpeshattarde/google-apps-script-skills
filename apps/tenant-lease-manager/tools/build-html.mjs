import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const THEME_CSS = fs.readFileSync(path.join(REPO_ROOT, 'shared/ui/theme.css'), 'utf8');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AKcelerateHQ Rental Property &amp; Tenant Lease Manager</title>
<style>
/* Reset & Base */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --primary: #059669;
  --primary-hover: #047857;
  --primary-glow: rgba(5, 150, 105, 0.25);
  --accent: #0f172a;
  --accent-hover: #1e293b;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --border: #e2e8f0;
  --border-focus: #059669;
  --text: #0f172a;
  --text-muted: #64748b;
  --text-dim: #94a3b8;
  --danger: #ef4444;
  --warning: #f59e0b;
  --success: #10b981;
  --info: #0284c7;
  --font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.04);
}
[data-theme="dark"] {
  --bg: #090f1d;
  --surface: #10192e;
  --surface-raised: #18243e;
  --border: #1e2d4a;
  --border-focus: #10b981;
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --primary-glow: rgba(16, 185, 129, 0.2);
}
body {
  font-family: var(--font-family);
  background-color: var(--bg);
  color: var(--text);
  min-height: 100vh;
  display: flex;
  overflow-x: hidden;
}

/* Layout */
.app-sidebar {
  width: 250px;
  background-color: var(--surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  height: 100vh;
  z-index: 20;
}
.sidebar-brand {
  padding: 20px 16px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
}
.sidebar-logo {
  font-size: 24px;
  line-height: 1;
}
.brand-text h1 {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.3px;
}
.brand-text p {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}
.nav-menu {
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  overflow-y: auto;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}
.nav-item:hover {
  background-color: rgba(5, 150, 105, 0.08);
  color: var(--primary);
}
.nav-item.active {
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 600;
}
.nav-icon {
  font-size: 16px;
}
.sidebar-footer {
  padding: 14px 16px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.user-pill {
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
}
.user-role {
  font-size: 10px;
  text-transform: uppercase;
  color: var(--primary);
  font-weight: 700;
}
.theme-btn {
  background: none;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 6px;
  cursor: pointer;
  color: var(--text);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Main Content */
.app-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100vh;
  overflow-y: auto;
}
.top-header {
  padding: 16px 28px;
  background-color: var(--surface);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 10;
}
.page-title {
  font-size: 18px;
  font-weight: 700;
}
.header-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

/* Views Container */
.view-container {
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.view-section {
  display: none;
}
.view-section.active {
  display: block;
}

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.kpi-card {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: relative;
  overflow: hidden;
}
.kpi-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
}
.kpi-card.accent-emerald::before { background-color: #059669; }
.kpi-card.accent-blue::before { background-color: #2563eb; }
.kpi-card.accent-amber::before { background-color: #d97706; }
.kpi-card.accent-purple::before { background-color: #7c3aed; }
.kpi-card.accent-red::before { background-color: #ef4444; }
.kpi-card.accent-slate::before { background-color: #475569; }

.kpi-label {
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-muted);
  font-weight: 600;
  letter-spacing: 0.5px;
}
.kpi-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.2;
}
.kpi-sub {
  font-size: 11.5px;
  color: var(--text-muted);
}

/* Cards & Tables */
.card {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 18px 20px;
  box-shadow: var(--shadow-sm);
  margin-bottom: 18px;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.card-header h3 {
  font-size: 15px;
  font-weight: 700;
}
.table-responsive {
  width: 100%;
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}
.data-table th {
  padding: 10px 12px;
  background-color: var(--bg);
  color: var(--text-muted);
  font-weight: 600;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
.data-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  vertical-align: middle;
  white-space: nowrap;
}
.data-table tr:hover td {
  background-color: rgba(5, 150, 105, 0.03);
}

/* Badges */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}
.badge-emerald { background-color: rgba(5, 150, 105, 0.12); color: #047857; }
.badge-blue { background-color: rgba(37, 99, 235, 0.12); color: #1d4ed8; }
.badge-amber { background-color: rgba(245, 158, 11, 0.12); color: #b45309; }
.badge-red { background-color: rgba(239, 68, 68, 0.12); color: #b91c1c; }
.badge-slate { background-color: rgba(100, 116, 139, 0.12); color: #475569; }

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
}
.btn-primary {
  background-color: var(--primary);
  color: #ffffff;
}
.btn-primary:hover {
  background-color: var(--primary-hover);
}
.btn-secondary {
  background-color: var(--surface);
  border-color: var(--border);
  color: var(--text);
}
.btn-secondary:hover {
  background-color: var(--bg);
}
.btn-sm {
  padding: 5px 10px;
  font-size: 12px;
}
.btn-icon {
  padding: 6px;
  border-radius: var(--radius-sm);
}

/* Modals */
.modal-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(2px);
  z-index: 50;
  align-items: center;
  justify-content: center;
}
.modal-overlay.active {
  display: flex;
}
.modal-box {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  width: 92%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
}
.modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.modal-header h3 {
  font-size: 16px;
  font-weight: 700;
}
.modal-close {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--text-muted);
  cursor: pointer;
}
.modal-body {
  padding: 20px;
}
.form-group {
  margin-bottom: 14px;
}
.form-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.form-control {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background-color: var(--surface);
  color: var(--text);
  font-size: 13px;
  outline: none;
}
.form-control:focus {
  border-color: var(--border-focus);
}
.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.filter-bar {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.filter-bar select, .filter-bar input {
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background-color: var(--surface);
  color: var(--text);
  font-size: 12.5px;
}

/* Toast */
.toast-msg {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background-color: var(--accent);
  color: #ffffff;
  padding: 10px 18px;
  border-radius: var(--radius-md);
  font-size: 13px;
  box-shadow: var(--shadow-lg);
  z-index: 99;
  display: none;
  animation: fadeIn 0.2s ease;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}



@media (max-width: 900px) {
  body { flex-direction: column; }
  .app-sidebar { width: 100%; height: auto; position: static; }
  .form-row { grid-template-columns: 1fr; }
}
</style>
<!-- SHARED: ui/theme.css (edit shared/ui/theme.css, then run: npm run shared:sync) -->
<style id="akc-theme">
${THEME_CSS}
</style>
<!-- /SHARED: ui/theme.css -->
</head>
<body data-boot="<?= bootJson ?>">

<div class="app-sidebar">
  <div class="sidebar-brand">
    <div class="sidebar-logo">🏢</div>
    <div class="brand-text">
      <h1>AKcelerateHQ</h1>
      <p>Rental Property &amp; Leases</p>
    </div>
  </div>
  <div class="nav-menu">
    <div class="nav-item active" data-view="dashboard">
      <span class="nav-icon">📊</span>
      <span>Dashboard</span>
    </div>
    <div class="nav-item" data-view="properties">
      <span class="nav-icon">🏘️</span>
      <span>Properties</span>
    </div>
    <div class="nav-item" data-view="leases">
      <span class="nav-icon">📜</span>
      <span>Leases</span>
    </div>
    <div class="nav-item" data-view="rentroll">
      <span class="nav-icon">💰</span>
      <span>Rent Roll</span>
    </div>
    <div class="nav-item" data-view="deposits">
      <span class="nav-icon">🛡️</span>
      <span>Deposits</span>
    </div>
    <div class="nav-item" data-view="maintenance">
      <span class="nav-icon">🔧</span>
      <span>Maintenance</span>
    </div>
    <div class="nav-item" data-view="settings">
      <span class="nav-icon">⚙️</span>
      <span>Settings</span>
    </div>
  </div>
  <div class="sidebar-footer">
    <div class="user-pill">
      <span id="nav-user-email">admin@example.com</span>
      <span class="user-role" id="nav-user-role">ADMIN</span>
    </div>
    <button class="theme-btn" id="theme-toggle" title="Toggle theme">🌓</button>
  </div>
</div>

<div class="app-main">
  <div class="top-header">
    <div class="page-title" id="top-title">Rental Property &amp; Tenant Lease Desk</div>
    <div class="header-actions">
      <button class="btn btn-secondary btn-sm" id="btn-quick-rent-roll">+ Generate Rent Roll</button>
      <button class="btn btn-primary btn-sm" id="btn-quick-lease">+ New Lease</button>
    </div>
  </div>

  <div class="view-container">

    <!-- VIEW: Dashboard -->
    <section class="view-section active" id="view-dashboard">
      <div class="kpi-grid">
        <div class="kpi-card accent-emerald">
          <div class="kpi-label">Units &amp; Occupancy</div>
          <div class="kpi-value" id="kpi-occupancy">0%</div>
          <div class="kpi-sub" id="kpi-occupancy-sub">0 of 0 occupied</div>
        </div>
        <div class="kpi-card accent-blue">
          <div class="kpi-label">Monthly Rent Roll</div>
          <div class="kpi-value" id="kpi-monthly-roll">₹0</div>
          <div class="kpi-sub">Total active lease demands</div>
        </div>
        <div class="kpi-card accent-purple">
          <div class="kpi-label">MTD Rent Collected</div>
          <div class="kpi-value" id="kpi-mtd-collected">₹0</div>
          <div class="kpi-sub">Received this calendar month</div>
        </div>
        <div class="kpi-card accent-red">
          <div class="kpi-label">Overdue Rent</div>
          <div class="kpi-value" id="kpi-overdue-balance">₹0</div>
          <div class="kpi-sub">Outstanding tenant balance</div>
        </div>
        <div class="kpi-card accent-amber">
          <div class="kpi-label">Expiring in 60 Days</div>
          <div class="kpi-value" id="kpi-expiring-leases">0</div>
          <div class="kpi-sub">Lease renewals to negotiate</div>
        </div>
        <div class="kpi-card accent-slate">
          <div class="kpi-label">Open Maintenance</div>
          <div class="kpi-value" id="kpi-open-tickets">0</div>
          <div class="kpi-sub">Unresolved repair tickets</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Impending Lease Expirations (Next 60 Days)</h3>
          <button class="btn btn-secondary btn-sm" onclick="switchView('leases')">View All Leases</button>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Lease ID</th>
                <th>Property Unit</th>
                <th>Tenant Name</th>
                <th>Monthly Rent</th>
                <th>Expiry Date</th>
                <th>Days Left</th>
                <th>Stage</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="dash-expirations-table">
              <tr><td colspan="8" style="text-align:center; color:var(--text-muted);">Loading expirations...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Recent Monthly Rent Demands</h3>
          <button class="btn btn-secondary btn-sm" onclick="switchView('rentroll')">Open Rent Roll</button>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Demand ID</th>
                <th>Tenant Name</th>
                <th>Month</th>
                <th>Total Due</th>
                <th>Paid Amount</th>
                <th>Balance</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="dash-rentroll-table">
              <tr><td colspan="8" style="text-align:center; color:var(--text-muted);">Loading rent demands...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Properties -->
    <section class="view-section" id="view-properties">
      <div class="card">
        <div class="card-header">
          <h3>Master Properties &amp; Rental Units Directory</h3>
          <div class="card-actions">
            <button class="btn btn-primary btn-sm" id="btn-create-property">+ Add Property Unit</button>
          </div>
        </div>
        <div class="filter-bar">
          <select id="filter-property-type">
            <option value="all">All Property Types</option>
            <option value="Residential Apartment">Residential Apartment</option>
            <option value="Commercial Office">Commercial Office</option>
            <option value="Retail Shop">Retail Shop</option>
            <option value="Warehouse / Industrial">Warehouse / Industrial</option>
            <option value="Co-living / PG">Co-living / PG</option>
          </select>
          <select id="filter-property-status">
            <option value="all">All Statuses</option>
            <option value="Vacant">Vacant</option>
            <option value="Occupied">Occupied</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Notice Period">Notice Period</option>
          </select>
          <input type="text" id="search-properties" placeholder="Search property, unit, address, owner...">
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Unit Code</th>
                <th>Property / Complex</th>
                <th>Unit No</th>
                <th>Type</th>
                <th>Owner / Landlord</th>
                <th>Base Rent</th>
                <th>Maintenance</th>
                <th>Deposit</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="properties-table-body">
              <tr><td colspan="10" style="text-align:center; color:var(--text-muted);">Loading properties...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Leases -->
    <section class="view-section" id="view-leases">
      <div class="card">
        <div class="card-header">
          <h3>Tenant Lease Agreements</h3>
          <div class="card-actions">
            <button class="btn btn-primary btn-sm" id="btn-create-lease">+ Execute New Lease</button>
          </div>
        </div>
        <div class="filter-bar">
          <select id="filter-lease-stage">
            <option value="all">All Lease Stages</option>
            <option value="Active In-Force">Active In-Force</option>
            <option value="Expiring Soon">Expiring Soon</option>
            <option value="Notice Period">Notice Period</option>
            <option value="Renewed">Renewed</option>
            <option value="Terminated">Terminated</option>
          </select>
          <input type="text" id="search-leases" placeholder="Search tenant, property, lease ID, phone...">
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Lease ID</th>
                <th>Property &amp; Unit</th>
                <th>Tenant Name</th>
                <th>Phone</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Rent Due Day</th>
                <th>Monthly Rent</th>
                <th>Deposit Held</th>
                <th>Stage</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="leases-table-body">
              <tr><td colspan="11" style="text-align:center; color:var(--text-muted);">Loading lease agreements...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Rent Roll -->
    <section class="view-section" id="view-rentroll">
      <div class="card">
        <div class="card-header">
          <h3>Monthly Rent Roll &amp; Collection Ledger</h3>
          <div class="card-actions">
            <button class="btn btn-secondary btn-sm" id="btn-generate-rent-roll">+ Generate Monthly Demands</button>
          </div>
        </div>
        <div class="filter-bar">
          <select id="filter-rent-status">
            <option value="all">All Payment Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Paid On-Time">Paid On-Time</option>
            <option value="Paid Late">Paid Late</option>
            <option value="Overdue">Overdue</option>
          </select>
          <input type="text" id="search-rentroll" placeholder="Search tenant, demand ID, ref...">
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Demand ID</th>
                <th>Tenant Name</th>
                <th>Month</th>
                <th>Base Rent</th>
                <th>Maintenance</th>
                <th>Utilities</th>
                <th>Late Fee</th>
                <th>Total Demand</th>
                <th>Paid Amount</th>
                <th>Balance Due</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="rentroll-table-body">
              <tr><td colspan="13" style="text-align:center; color:var(--text-muted);">Loading rent roll demands...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Deposits -->
    <section class="view-section" id="view-deposits">
      <div class="card">
        <div class="card-header">
          <h3>Security Deposit Escrow Desk</h3>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Deposit ID</th>
                <th>Lease ID</th>
                <th>Tenant Name</th>
                <th>Deposit Received</th>
                <th>Damage Deductions</th>
                <th>Unpaid Dues</th>
                <th>Net Refundable</th>
                <th>Refund Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="deposits-table-body">
              <tr><td colspan="10" style="text-align:center; color:var(--text-muted);">Loading deposit escrow records...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Maintenance -->
    <section class="view-section" id="view-maintenance">
      <div class="card">
        <div class="card-header">
          <h3>Facility Maintenance &amp; Repair Desk</h3>
          <div class="card-actions">
            <button class="btn btn-primary btn-sm" id="btn-create-maintenance">+ Log Issue Ticket</button>
          </div>
        </div>
        <div class="filter-bar">
          <select id="filter-maintenance-category">
            <option value="all">All Categories</option>
            <option value="Plumbing">Plumbing</option>
            <option value="Electrical">Electrical</option>
            <option value="HVAC / AC">HVAC / AC</option>
            <option value="Carpentry / Lock">Carpentry / Lock</option>
            <option value="Water Seepage">Water Seepage</option>
            <option value="Pest Control">Pest Control</option>
          </select>
          <select id="filter-maintenance-status">
            <option value="all">All Statuses</option>
            <option value="Reported">Reported</option>
            <option value="Technician Assigned">Technician Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Property Unit</th>
                <th>Tenant</th>
                <th>Category</th>
                <th>Issue Description</th>
                <th>Reported Date</th>
                <th>Assigned Vendor</th>
                <th>Cost (₹)</th>
                <th>Borne By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="maintenance-table-body">
              <tr><td colspan="11" style="text-align:center; color:var(--text-muted);">Loading maintenance tickets...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Settings -->
    <section class="view-section" id="view-settings">
      <div class="card">
        <div class="card-header">
          <h3>Property Desk Settings &amp; WhatsApp Notifications</h3>
        </div>
        <div style="display:flex; flex-direction:column; gap:16px;">
          <div>
            <p style="font-size:13.5px; color:var(--text-muted); margin-bottom:12px;">
              Manage rental parameters, preview automated WhatsApp payment receipts and overdue alerts, and seed synthetic demo data.
            </p>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn btn-secondary" id="btn-settings-seed">🌱 Re-seed Demo Data</button>
              <button class="btn btn-secondary" id="btn-open-wa-modal">📱 WhatsApp Notification Generator</button>
            </div>
          </div>
          <div style="border-top:1px solid var(--border); padding-top:16px;">
            <div class="form-row">
              <div class="form-group">
                <label>Default Rent Late Fee (₹ / Day)</label>
                <input type="number" class="form-control" value="100" readonly>
              </div>
              <div class="form-group">
                <label>Standard Annual Rent Escalation (%)</label>
                <input type="number" class="form-control" value="5" readonly>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Security Deposit Escrow Policy</label>
                <input type="text" class="form-control" value="2 Months Base Rent" readonly>
              </div>
              <div class="form-group">
                <label>UPI Payment VPA Address</label>
                <input type="text" class="form-control" value="rentals@akceleratehq" readonly>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div>
</div>

<!-- MODAL: Property Unit -->
<div class="modal-overlay" id="modal-property">
  <div class="modal-box">
    <div class="modal-header">
      <h3 id="modal-property-title">Add Rental Property Unit</h3>
      <button class="modal-close" onclick="closeModal('modal-property')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-property">
        <div class="form-row">
          <div class="form-group">
            <label>Property / Building Name *</label>
            <input type="text" class="form-control" id="prop-name" placeholder="e.g. Lodha Grand Residences" required>
          </div>
          <div class="form-group">
            <label>Unit / Flat / Shop Number *</label>
            <input type="text" class="form-control" id="prop-unit" placeholder="e.g. Flat 1204 / Shop G-3" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Property Type</label>
            <select class="form-control" id="prop-type">
              <option value="Residential Apartment">Residential Apartment</option>
              <option value="Commercial Office">Commercial Office</option>
              <option value="Retail Shop">Retail Shop</option>
              <option value="Warehouse / Industrial">Warehouse / Industrial</option>
              <option value="Co-living / PG">Co-living / PG</option>
            </select>
          </div>
          <div class="form-group">
            <label>Furnishing Status</label>
            <select class="form-control" id="prop-furnishing">
              <option value="Fully Furnished">Fully Furnished</option>
              <option value="Semi-Furnished" selected>Semi-Furnished</option>
              <option value="Bare Shell">Bare Shell</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Complete Address / Location</label>
          <input type="text" class="form-control" id="prop-address" placeholder="Location, Street, City">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Landlord / Owner Name</label>
            <input type="text" class="form-control" id="prop-owner" placeholder="Owner Name">
          </div>
          <div class="form-group">
            <label>Landlord Phone</label>
            <input type="text" class="form-control" id="prop-phone" placeholder="+919820011223">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Expected Base Rent (₹/mo) *</label>
            <input type="number" class="form-control" id="prop-rent" placeholder="45000" required>
          </div>
          <div class="form-group">
            <label>Maintenance Charge (₹/mo)</label>
            <input type="number" class="form-control" id="prop-maint" placeholder="4500">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Security Deposit (₹)</label>
            <input type="number" class="form-control" id="prop-deposit" placeholder="Auto: 2x Rent">
          </div>
          <div class="form-group">
            <label>Unit Status</label>
            <select class="form-control" id="prop-status">
              <option value="Vacant">Vacant</option>
              <option value="Occupied">Occupied</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Notice Period">Notice Period</option>
            </select>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-property')">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Property</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: Lease Agreement -->
<div class="modal-overlay" id="modal-lease">
  <div class="modal-box">
    <div class="modal-header">
      <h3>Execute Tenant Lease Agreement</h3>
      <button class="modal-close" onclick="closeModal('modal-lease')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-lease">
        <div class="form-group">
          <label>Select Rental Property Unit *</label>
          <select class="form-control" id="lease-property-select" required>
            <option value="">-- Choose Unit --</option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Tenant Name / Legal Entity *</label>
            <input type="text" class="form-control" id="lease-tenant-name" placeholder="Rahul Sharma / Acme Corp" required>
          </div>
          <div class="form-group">
            <label>Tenant WhatsApp Phone *</label>
            <input type="text" class="form-control" id="lease-tenant-phone" placeholder="+919876543210" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Tenant Email</label>
            <input type="email" class="form-control" id="lease-tenant-email" placeholder="tenant@example.com">
          </div>
          <div class="form-group">
            <label>PAN / Aadhaar / GSTIN</label>
            <input type="text" class="form-control" id="lease-tenant-pan" placeholder="Tax ID / Verification">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Lease Start Date *</label>
            <input type="date" class="form-control" id="lease-start-date" required>
          </div>
          <div class="form-group">
            <label>Lease End Date (Default: 11 Mo)</label>
            <input type="date" class="form-control" id="lease-end-date">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Agreed Monthly Rent (₹) *</label>
            <input type="number" class="form-control" id="lease-rent" required>
          </div>
          <div class="form-group">
            <label>Monthly Maintenance (₹)</label>
            <input type="number" class="form-control" id="lease-maint" value="0">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Security Deposit Collected (₹) *</label>
            <input type="number" class="form-control" id="lease-deposit" required>
          </div>
          <div class="form-group">
            <label>Monthly Rent Due Day (1-28)</label>
            <input type="number" class="form-control" id="lease-due-day" value="5" min="1" max="28">
          </div>
        </div>
        <div class="form-group">
          <label>Special Terms &amp; Parking Slots</label>
          <input type="text" class="form-control" id="lease-notes" placeholder="e.g. 5% annual escalation, 1 parking slot">
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-lease')">Cancel</button>
          <button type="submit" class="btn btn-primary">Execute Lease</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: Generate Rent Roll -->
<div class="modal-overlay" id="modal-generate-rent">
  <div class="modal-box" style="max-width:440px;">
    <div class="modal-header">
      <h3>Generate Monthly Rent Roll</h3>
      <button class="modal-close" onclick="closeModal('modal-generate-rent')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-generate-rent">
        <div class="form-group">
          <label>Select Billing Cycle (YYYY-MM)</label>
          <input type="month" class="form-control" id="gen-billing-month" required>
        </div>
        <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:16px;">
          This generates individual rent invoices for all active lease agreements with pre-calculated base rent, maintenance charges, and standard due dates.
        </p>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-generate-rent')">Cancel</button>
          <button type="submit" class="btn btn-primary">Generate Demands</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: Record Rent Payment -->
<div class="modal-overlay" id="modal-pay-rent">
  <div class="modal-box" style="max-width:480px;">
    <div class="modal-header">
      <h3>Record Rent Payment</h3>
      <button class="modal-close" onclick="closeModal('modal-pay-rent')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-pay-rent">
        <input type="hidden" id="pay-rent-id">
        <div class="form-group">
          <label>Tenant &amp; Demand Reference</label>
          <input type="text" class="form-control" id="pay-rent-tenant" readonly>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Amount Paid (₹) *</label>
            <input type="number" class="form-control" id="pay-rent-amount" required>
          </div>
          <div class="form-group">
            <label>Payment Date *</label>
            <input type="date" class="form-control" id="pay-rent-date" required>
          </div>
        </div>
        <div class="form-group">
          <label>Transaction / UPI / Cheque Reference *</label>
          <input type="text" class="form-control" id="pay-rent-ref" placeholder="e.g. UPI/HDFC/2026/88992" required>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-pay-rent')">Cancel</button>
          <button type="submit" class="btn btn-primary">Confirm Payment</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: Settle Deposit -->
<div class="modal-overlay" id="modal-settle-deposit">
  <div class="modal-box" style="max-width:480px;">
    <div class="modal-header">
      <h3>Settle Security Deposit Escrow</h3>
      <button class="modal-close" onclick="closeModal('modal-settle-deposit')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-settle-deposit">
        <input type="hidden" id="settle-dep-id">
        <div class="form-group">
          <label>Tenant &amp; Property</label>
          <input type="text" class="form-control" id="settle-dep-tenant" readonly>
        </div>
        <div class="form-group">
          <label>Total Deposit Held in Escrow (₹)</label>
          <input type="number" class="form-control" id="settle-dep-total" readonly>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Deductions for Damages / Paint (₹)</label>
            <input type="number" class="form-control" id="settle-dep-damages" value="0">
          </div>
          <div class="form-group">
            <label>Deductions for Unpaid Dues (₹)</label>
            <input type="number" class="form-control" id="settle-dep-unpaid" value="0">
          </div>
        </div>
        <div class="form-group">
          <label>Net Refundable to Tenant (₹)</label>
          <input type="number" class="form-control" id="settle-dep-net" readonly style="font-weight:700; color:var(--primary);">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Refund Date</label>
            <input type="date" class="form-control" id="settle-dep-date">
          </div>
          <div class="form-group">
            <label>Bank NEFT / UPI Ref</label>
            <input type="text" class="form-control" id="settle-dep-ref" placeholder="NEFT Transaction ID">
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-settle-deposit')">Cancel</button>
          <button type="submit" class="btn btn-primary">Process Settlement</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: Maintenance Ticket -->
<div class="modal-overlay" id="modal-maintenance">
  <div class="modal-box">
    <div class="modal-header">
      <h3>Log Facility Maintenance Request</h3>
      <button class="modal-close" onclick="closeModal('modal-maintenance')">&times;</button>
    </div>
    <div class="modal-body">
      <form id="form-maintenance">
        <div class="form-group">
          <label>Select Property Unit *</label>
          <select class="form-control" id="maint-prop-select" required>
            <option value="">-- Choose Unit --</option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Issue Category</label>
            <select class="form-control" id="maint-category">
              <option value="Plumbing">Plumbing</option>
              <option value="Electrical">Electrical</option>
              <option value="HVAC / AC">HVAC / AC</option>
              <option value="Carpentry / Lock">Carpentry / Lock</option>
              <option value="Water Seepage">Water Seepage</option>
              <option value="Pest Control">Pest Control</option>
            </select>
          </div>
          <div class="form-group">
            <label>Reported Date</label>
            <input type="date" class="form-control" id="maint-date">
          </div>
        </div>
        <div class="form-group">
          <label>Issue Description *</label>
          <textarea class="form-control" id="maint-desc" rows="3" placeholder="Describe the damage, leak, or electrical fault..." required></textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Assigned Vendor / Technician</label>
            <input type="text" class="form-control" id="maint-vendor" placeholder="e.g. Metro Electricals">
          </div>
          <div class="form-group">
            <label>Estimated / Actual Cost (₹)</label>
            <input type="number" class="form-control" id="maint-cost" value="0">
          </div>
        </div>
        <div class="form-group">
          <label>Cost Borne By</label>
          <select class="form-control" id="maint-borne">
            <option value="Landlord">Landlord</option>
            <option value="Tenant">Tenant</option>
          </select>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('modal-maintenance')">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Ticket</button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- MODAL: WhatsApp Templates -->
<div class="modal-overlay" id="modal-whatsapp">
  <div class="modal-box" style="max-width:680px;">
    <div class="modal-header">
      <h3>📱 1-Click WhatsApp Notification Generator</h3>
      <button class="modal-close" onclick="closeModal('modal-whatsapp')">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label>Select Lease Agreement to Format Notice</label>
        <select class="form-control" id="wa-lease-select">
          <option value="">-- Choose Lease --</option>
        </select>
      </div>
      <div id="wa-templates-container" style="display:flex; flex-direction:column; gap:14px; margin-top:14px;">
        <!-- Injected dynamically -->
      </div>
    </div>
  </div>
</div>

<div class="toast-msg" id="toast-msg"></div>

<script>
// Synchronous plain-file check
if (!window.__localindex && (!window.google || !window.google.script)) {
  var banner = document.createElement('div');
  banner.id = 'gas-not-connected';
  banner.className = 'notice warn';
  banner.setAttribute('role', 'alert');
  banner.style.margin = '12px 16px 0';
  banner.style.padding = '8px 14px';
  banner.style.background = '#fee2e2';
  banner.style.border = '1px solid #ef4444';
  banner.style.borderRadius = '6px';
  banner.style.color = '#991b1b';
  banner.style.fontSize = '12px';
  banner.textContent = 'Not connected to Google Apps Script. Open localindex.html in this app folder for the local preview, or copy the published template.';
  document.body.prepend(banner);
}

// State
var APP_STATE = {
  user: { email: 'admin@example.com', role: 'admin' },
  properties: [],
  leases: [],
  rentroll: [],
  deposits: [],
  maintenance: [],
  kpis: {}
};

function getTodayStr() {
  var d = new Date();
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function formatINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

function showToast(msg) {
  var t = document.getElementById('toast-msg');
  if (!t) return;
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(function() { t.style.display = 'none'; }, 3500);
}

function callApi(action, params) {
  return new Promise(function(resolve, reject) {
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(res) {
          if (res && res.ok) {
            resolve(res);
          } else {
            reject(new Error(res && res.error ? (res.error.message || res.error) : 'API error'));
          }
        })
        .withFailureHandler(function(err) { reject(err); })
        .api(action, params);
    } else {
      reject(new Error('Google Apps Script environment not available'));
    }
  });
}

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach(function(s) { s.classList.remove('active'); });
  document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });

  var section = document.getElementById('view-' + viewName);
  if (section) section.classList.add('active');
  var navItem = document.querySelector('.nav-item[data-view="' + viewName + '"]');
  if (navItem) navItem.classList.add('active');

  var titles = {
    dashboard: 'Rental Property & Tenant Lease Desk',
    properties: 'Properties & Units Directory',
    leases: 'Tenant Lease Agreements',
    rentroll: 'Monthly Rent Roll & Collections',
    deposits: 'Security Deposit Escrow Desk',
    maintenance: 'Facility Maintenance & Repair Desk',
    settings: 'Property Desk ERP Settings'
  };
  var topTitle = document.getElementById('top-title');
  if (topTitle) topTitle.textContent = titles[viewName] || 'Property Desk';

  if (viewName === 'dashboard') loadDashboard();
  else if (viewName === 'properties') loadProperties();
  else if (viewName === 'leases') loadLeases();
  else if (viewName === 'rentroll') loadRentRoll();
  else if (viewName === 'deposits') loadDeposits();
  else if (viewName === 'maintenance') loadMaintenance();
}

function openModal(id) {
  var el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function closeModal(id) {
  var el = document.getElementById(id);
  if (el) el.classList.remove('active');
}

// Data loaders
function loadDashboard() {
  callApi('dashboard.get', {}).then(function(res) {
    if (!res || !res.ok) return;
    var data = res.data;
    var kpis = data.kpis || {};

    document.getElementById('kpi-occupancy').textContent = (kpis.occupancyPercent || 0) + '%';
    document.getElementById('kpi-occupancy-sub').textContent = (kpis.occupiedUnitsCount || 0) + ' of ' + (kpis.totalUnitsCount || 0) + ' occupied';
    document.getElementById('kpi-monthly-roll').textContent = formatINR(kpis.monthlyRentRollDue);
    document.getElementById('kpi-mtd-collected').textContent = formatINR(kpis.mtdRentCollected);
    document.getElementById('kpi-overdue-balance').textContent = formatINR(kpis.overdueRentBalance);
    document.getElementById('kpi-expiring-leases').textContent = kpis.expiring60DaysCount || 0;
    document.getElementById('kpi-open-tickets').textContent = kpis.openMaintenanceCount || 0;

    // Upcoming Expirations
    var expTbody = document.getElementById('dash-expirations-table');
    if (expTbody) {
      var exps = data.upcomingExpirations || [];
      if (!exps.length) {
        expTbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:var(--text-muted);">No leases expiring in next 60 days.</td></tr>';
      } else {
        expTbody.innerHTML = exps.map(function(l) {
          return '<tr>' +
            '<td><strong>' + l.id + '</strong></td>' +
            '<td>' + l.propertyName + '</td>' +
            '<td>' + l.tenantName + '</td>' +
            '<td>' + formatINR(l.monthlyRent) + '</td>' +
            '<td>' + l.leaseEndDate + '</td>' +
            '<td><span class="badge badge-amber">' + (l.daysRemaining !== undefined ? l.daysRemaining + 'd' : '60d') + '</span></td>' +
            '<td><span class="badge badge-emerald">' + l.stage + '</span></td>' +
            '<td><button class="btn btn-secondary btn-sm" onclick="openWhatsAppModal(\\'' + l.id + '\\')">WhatsApp Notice</button></td>' +
          '</tr>';
        }).join('');
      }
    }

    // Recent Rent demands
    var rentTbody = document.getElementById('dash-rentroll-table');
    if (rentTbody) {
      var dues = data.recentRentDues || [];
      if (!dues.length) {
        rentTbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:var(--text-muted);">No rent roll records found.</td></tr>';
      } else {
        rentTbody.innerHTML = dues.map(function(r) {
          var badgeClass = r.status === 'Paid On-Time' ? 'badge-emerald' : r.status === 'Overdue' ? 'badge-red' : 'badge-amber';
          return '<tr>' +
            '<td><strong>' + r.id + '</strong></td>' +
            '<td>' + r.tenantName + '</td>' +
            '<td>' + r.billingMonth + '</td>' +
            '<td>' + formatINR(r.totalDue) + '</td>' +
            '<td>' + formatINR(r.paidAmount) + '</td>' +
            '<td><strong>' + formatINR(r.balanceDue) + '</strong></td>' +
            '<td>' + r.dueDate + '</td>' +
            '<td><span class="badge ' + badgeClass + '">' + r.status + '</span></td>' +
          '</tr>';
        }).join('');
      }
    }
  });
}

function loadProperties() {
  var pType = document.getElementById('filter-property-type').value;
  var pStat = document.getElementById('filter-property-status').value;
  var search = document.getElementById('search-properties').value;

  callApi('properties.list', { propertyType: pType, status: pStat, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.properties = res.data.properties || [];
    renderPropertiesTable(APP_STATE.properties);
    populatePropertySelects(APP_STATE.properties);
  });
}

function renderPropertiesTable(list) {
  var tbody = document.getElementById('properties-table-body');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:var(--text-muted);">No property units found.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(p) {
    var statBadge = p.status === 'Occupied' ? 'badge-emerald' : p.status === 'Vacant' ? 'badge-blue' : 'badge-amber';
    return '<tr>' +
      '<td><strong>' + p.id + '</strong></td>' +
      '<td>' + p.propertyName + '</td>' +
      '<td>' + p.unitNumber + '</td>' +
      '<td>' + p.propertyType + '</td>' +
      '<td>' + (p.ownerLandlord || 'Self') + '</td>' +
      '<td>' + formatINR(p.monthlyRent) + '</td>' +
      '<td>' + formatINR(p.maintenanceCharge) + '</td>' +
      '<td>' + formatINR(p.securityDeposit) + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + p.status + '</span></td>' +
      '<td>' +
        (p.status === 'Vacant' ? '<button class="btn btn-primary btn-sm" onclick="startLeaseForProperty(\\'' + p.id + '\\')">Lease Unit</button>' : '<button class="btn btn-secondary btn-sm" onclick="switchView(\\'' + 'leases' + '\\')">View Lease</button>') +
      '</td>' +
    '</tr>';
  }).join('');
}

function populatePropertySelects(list) {
  var s1 = document.getElementById('lease-property-select');
  var s2 = document.getElementById('maint-prop-select');
  var options = '<option value="">-- Choose Unit --</option>' + list.map(function(p) {
    return '<option value="' + p.id + '">' + p.propertyName + ' (' + p.unitNumber + ')</option>';
  }).join('');
  if (s1) s1.innerHTML = options;
  if (s2) s2.innerHTML = options;
}

function loadLeases() {
  var stage = document.getElementById('filter-lease-stage').value;
  var search = document.getElementById('search-leases').value;

  callApi('leases.list', { stage: stage, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.leases = res.data.leases || [];
    renderLeasesTable(APP_STATE.leases);
    populateLeaseSelects(APP_STATE.leases);
  });
}

function renderLeasesTable(list) {
  var tbody = document.getElementById('leases-table-body');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; color:var(--text-muted);">No lease agreements found.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(l) {
    var stageBadge = l.stage === 'Active In-Force' ? 'badge-emerald' : l.stage === 'Expiring Soon' ? 'badge-amber' : 'badge-slate';
    return '<tr>' +
      '<td><strong>' + l.id + '</strong></td>' +
      '<td>' + l.propertyName + '</td>' +
      '<td>' + l.tenantName + '</td>' +
      '<td>' + (l.tenantPhone || 'N/A') + '</td>' +
      '<td>' + l.leaseStartDate + '</td>' +
      '<td>' + l.leaseEndDate + '</td>' +
      '<td>' + (l.rentDueDay || 5) + 'th</td>' +
      '<td>' + formatINR(l.monthlyRent) + '</td>' +
      '<td>' + formatINR(l.securityDepositHeld) + '</td>' +
      '<td><span class="badge ' + stageBadge + '">' + l.stage + '</span></td>' +
      '<td>' +
        '<button class="btn btn-secondary btn-sm" onclick="openWhatsAppModal(\\'' + l.id + '\\')" title="Send WhatsApp">📱</button> ' +
        (l.stage === 'Active In-Force' || l.stage === 'Expiring Soon' ? '<button class="btn btn-secondary btn-sm" onclick="terminateLease(\\'' + l.id + '\\')">Vacate</button>' : '') +
      '</td>' +
    '</tr>';
  }).join('');
}

function populateLeaseSelects(list) {
  var s = document.getElementById('wa-lease-select');
  if (!s) return;
  s.innerHTML = '<option value="">-- Choose Lease --</option>' + list.map(function(l) {
    return '<option value="' + l.id + '">' + l.propertyName + ' (' + l.tenantName + ')</option>';
  }).join('');
}

function loadRentRoll() {
  var stat = document.getElementById('filter-rent-status').value;
  var search = document.getElementById('search-rentroll').value;

  callApi('rentroll.list', { status: stat, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.rentroll = res.data.records || [];
    renderRentRollTable(APP_STATE.rentroll);
  });
}

function renderRentRollTable(list) {
  var tbody = document.getElementById('rentroll-table-body');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="13" style="text-align:center; color:var(--text-muted);">No monthly rent demands found. Click "+ Generate Monthly Demands" to create.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(r) {
    var statClass = r.status === 'Paid On-Time' ? 'badge-emerald' : r.status === 'Paid Late' ? 'badge-amber' : r.status === 'Overdue' ? 'badge-red' : 'badge-slate';
    return '<tr>' +
      '<td><strong>' + r.id + '</strong></td>' +
      '<td>' + r.tenantName + '</td>' +
      '<td>' + r.billingMonth + '</td>' +
      '<td>' + formatINR(r.rentAmount) + '</td>' +
      '<td>' + formatINR(r.maintenanceAmount) + '</td>' +
      '<td>' + formatINR(r.utilityAmount) + '</td>' +
      '<td>' + formatINR(r.lateFee) + '</td>' +
      '<td><strong>' + formatINR(r.totalDue) + '</strong></td>' +
      '<td>' + formatINR(r.paidAmount) + '</td>' +
      '<td>' + (r.balanceDue > 0 ? '<span style="color:var(--danger); font-weight:700;">' + formatINR(r.balanceDue) + '</span>' : '₹0') + '</td>' +
      '<td>' + r.dueDate + '</td>' +
      '<td><span class="badge ' + statClass + '">' + r.status + '</span></td>' +
      '<td>' +
        (r.balanceDue > 0 ? '<button class="btn btn-primary btn-sm" onclick="openPayRentModal(\\'' + r.id + '\\', \\'' + r.tenantName + '\\', ' + r.balanceDue + ')">Record Pay</button>' : '<span style="font-size:12px; color:var(--success);">✓ Cleared</span>') +
      '</td>' +
    '</tr>';
  }).join('');
}

function loadDeposits() {
  callApi('deposits.list', {}).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.deposits = res.data.deposits || [];
    renderDepositsTable(APP_STATE.deposits);
  });
}

function renderDepositsTable(list) {
  var tbody = document.getElementById('deposits-table-body');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:var(--text-muted);">No deposit escrow records found.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(d) {
    var statBadge = d.status === 'Refunded & Closed' ? 'badge-slate' : 'badge-emerald';
    return '<tr>' +
      '<td><strong>' + d.id + '</strong></td>' +
      '<td>' + d.leaseId + '</td>' +
      '<td>' + d.tenantName + '</td>' +
      '<td>' + formatINR(d.totalDepositReceived) + '</td>' +
      '<td>' + formatINR(d.deductionDamages) + '</td>' +
      '<td>' + formatINR(d.deductionUnpaidRent) + '</td>' +
      '<td><strong style="color:var(--primary);">' + formatINR(d.netRefundable) + '</strong></td>' +
      '<td>' + (d.refundDate || 'Held') + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + d.status + '</span></td>' +
      '<td>' +
        (d.status !== 'Refunded & Closed' ? '<button class="btn btn-secondary btn-sm" onclick="openSettleDepositModal(\\'' + d.id + '\\', \\'' + d.tenantName + '\\', ' + d.totalDepositReceived + ')">Settle Refund</button>' : '<span style="font-size:12px; color:var(--text-muted);">Closed</span>') +
      '</td>' +
    '</tr>';
  }).join('');
}

function loadMaintenance() {
  var cat = document.getElementById('filter-maintenance-category').value;
  var stat = document.getElementById('filter-maintenance-status').value;

  callApi('maintenance.list', { category: cat, status: stat }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.maintenance = res.data.tickets || [];
    renderMaintenanceTable(APP_STATE.maintenance);
  });
}

function renderMaintenanceTable(list) {
  var tbody = document.getElementById('maintenance-table-body');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; color:var(--text-muted);">No maintenance tickets logged.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(function(t) {
    var statBadge = t.status === 'Resolved' ? 'badge-slate' : t.status === 'In Progress' ? 'badge-amber' : 'badge-red';
    return '<tr>' +
      '<td><strong>' + t.id + '</strong></td>' +
      '<td>' + t.propertyId + '</td>' +
      '<td>' + t.tenantName + '</td>' +
      '<td><span class="badge badge-blue">' + t.category + '</span></td>' +
      '<td>' + t.description + '</td>' +
      '<td>' + t.reportedDate + '</td>' +
      '<td>' + (t.vendorName || 'Unassigned') + '</td>' +
      '<td>' + formatINR(t.repairCost) + '</td>' +
      '<td>' + t.borneBy + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + t.status + '</span></td>' +
      '<td>' +
        (t.status !== 'Resolved' ? '<button class="btn btn-secondary btn-sm" onclick="resolveTicket(\\'' + t.id + '\\')">Mark Resolved</button>' : '✓') +
      '</td>' +
    '</tr>';
  }).join('');
}

// Modal actions
function openPayRentModal(rentId, tenant, balance) {
  document.getElementById('pay-rent-id').value = rentId;
  document.getElementById('pay-rent-tenant').value = tenant + ' (' + rentId + ')';
  document.getElementById('pay-rent-amount').value = balance;
  document.getElementById('pay-rent-date').value = getTodayStr();
  document.getElementById('pay-rent-ref').value = 'UPI/2026/' + Math.floor(10000 + Math.random() * 90000);
  openModal('modal-pay-rent');
}

function openSettleDepositModal(depId, tenant, total) {
  document.getElementById('settle-dep-id').value = depId;
  document.getElementById('settle-dep-tenant').value = tenant + ' (' + depId + ')';
  document.getElementById('settle-dep-total').value = total;
  document.getElementById('settle-dep-damages').value = 0;
  document.getElementById('settle-dep-unpaid').value = 0;
  document.getElementById('settle-dep-net').value = total;
  document.getElementById('settle-dep-date').value = getTodayStr();
  document.getElementById('settle-dep-ref').value = 'NEFT/HDFC/' + Math.floor(100000 + Math.random() * 900000);

  function recalc() {
    var tot = Number(document.getElementById('settle-dep-total').value) || 0;
    var dmg = Number(document.getElementById('settle-dep-damages').value) || 0;
    var unp = Number(document.getElementById('settle-dep-unpaid').value) || 0;
    document.getElementById('settle-dep-net').value = Math.max(0, tot - (dmg + unp));
  }
  document.getElementById('settle-dep-damages').oninput = recalc;
  document.getElementById('settle-dep-unpaid').oninput = recalc;

  openModal('modal-settle-deposit');
}

function startLeaseForProperty(propId) {
  switchView('leases');
  document.getElementById('lease-property-select').value = propId;
  openModal('modal-lease');
}

function terminateLease(leaseId) {
  if (!confirm('Are you sure you want to mark this lease as Terminated? The property unit will automatically return to Vacant status.')) return;
  callApi('leases.updateStage', { leaseId: leaseId, stage: 'Terminated' }).then(function(res) {
    if (res && res.ok) {
      showToast('Lease terminated. Property is now Vacant.');
      loadLeases();
      loadDashboard();
    }
  });
}

function resolveTicket(ticketId) {
  callApi('maintenance.updateStatus', { id: ticketId, status: 'Resolved' }).then(function(res) {
    if (res && res.ok) {
      showToast('Maintenance ticket marked resolved.');
      loadMaintenance();
      loadDashboard();
    }
  });
}

function openWhatsAppModal(leaseId) {
  if (leaseId) document.getElementById('wa-lease-select').value = leaseId;
  loadWhatsAppTemplates(leaseId);
  openModal('modal-whatsapp');
}

function loadWhatsAppTemplates(leaseId) {
  callApi('whatsapp.templates', { leaseId: leaseId }).then(function(res) {
    if (!res || !res.ok) return;
    var tmpls = res.data;
    var container = document.getElementById('wa-templates-container');
    if (!container) return;

    var keys = Object.keys(tmpls);
    container.innerHTML = keys.map(function(k) {
      var item = tmpls[k];
      var encText = encodeURIComponent(item.text);
      var link = 'https://api.whatsapp.com/send?phone=' + item.phone + '&text=' + encText;
      return '<div style="background-color:var(--bg); border:1px solid var(--border); border-radius:var(--radius-md); padding:12px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
          '<strong style="font-size:13px; color:var(--text);">' + item.title + '</strong>' +
          '<a href="' + link + '" target="_blank" class="btn btn-primary btn-sm" style="text-decoration:none;">Open in WhatsApp ↗</a>' +
        '</div>' +
        '<p style="font-size:12.5px; color:var(--text-muted); line-height:1.4;">' + item.text + '</p>' +
      '</div>';
    }).join('');
  });
}

// Form Handlers
document.addEventListener('DOMContentLoaded', function() {
  // Navigation
  document.querySelectorAll('.nav-item').forEach(function(item) {
    item.addEventListener('click', function() {
      var view = item.getAttribute('data-view');
      if (view) switchView(view);
    });
  });

  // Theme toggle
  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function() {
      var cur = document.documentElement.getAttribute('data-theme');
      var nxt = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', nxt);
    });
  }

  // Quick Action Buttons
  var qRent = document.getElementById('btn-quick-rent-roll');
  if (qRent) qRent.onclick = function() {
    document.getElementById('gen-billing-month').value = getTodayStr().slice(0, 7);
    openModal('modal-generate-rent');
  };

  var qLease = document.getElementById('btn-quick-lease');
  if (qLease) qLease.onclick = function() {
    document.getElementById('lease-start-date').value = getTodayStr();
    var d = new Date();
    d.setMonth(d.getMonth() + 11);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    document.getElementById('lease-end-date').value = y + '-' + m + '-' + day;
    openModal('modal-lease');
  };

  document.getElementById('btn-create-property').onclick = function() { openModal('modal-property'); };
  document.getElementById('btn-create-lease').onclick = function() { qLease.click(); };
  document.getElementById('btn-generate-rent-roll').onclick = function() { qRent.click(); };
  document.getElementById('btn-create-maintenance').onclick = function() {
    document.getElementById('maint-date').value = getTodayStr();
    openModal('modal-maintenance');
  };
  document.getElementById('btn-open-wa-modal').onclick = function() { openWhatsAppModal(); };

  // Form Property
  document.getElementById('form-property').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      propertyName: document.getElementById('prop-name').value,
      unitNumber: document.getElementById('prop-unit').value,
      propertyType: document.getElementById('prop-type').value,
      furnishingStatus: document.getElementById('prop-furnishing').value,
      address: document.getElementById('prop-address').value,
      ownerLandlord: document.getElementById('prop-owner').value,
      ownerPhone: document.getElementById('prop-phone').value,
      monthlyRent: document.getElementById('prop-rent').value,
      maintenanceCharge: document.getElementById('prop-maint').value,
      securityDeposit: document.getElementById('prop-deposit').value,
      status: document.getElementById('prop-status').value
    };
    callApi('properties.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Property unit added successfully.');
        closeModal('modal-property');
        document.getElementById('form-property').reset();
        loadProperties();
        loadDashboard();
      }
    });
  };

  // Form Lease
  document.getElementById('form-lease').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      propertyId: document.getElementById('lease-property-select').value,
      tenantName: document.getElementById('lease-tenant-name').value,
      tenantPhone: document.getElementById('lease-tenant-phone').value,
      tenantEmail: document.getElementById('lease-tenant-email').value,
      tenantPanAadhaar: document.getElementById('lease-tenant-pan').value,
      leaseStartDate: document.getElementById('lease-start-date').value,
      leaseEndDate: document.getElementById('lease-end-date').value,
      monthlyRent: document.getElementById('lease-rent').value,
      maintenanceDue: document.getElementById('lease-maint').value,
      securityDepositHeld: document.getElementById('lease-deposit').value,
      rentDueDay: document.getElementById('lease-due-day').value,
      notes: document.getElementById('lease-notes').value
    };
    callApi('leases.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Lease executed successfully.');
        closeModal('modal-lease');
        document.getElementById('form-lease').reset();
        loadLeases();
        loadProperties();
        loadDashboard();
      }
    });
  };

  // Form Generate Rent
  document.getElementById('form-generate-rent').onsubmit = function(e) {
    e.preventDefault();
    var bMonth = document.getElementById('gen-billing-month').value;
    callApi('rentroll.generate', { billingMonth: bMonth }).then(function(res) {
      if (res && res.ok) {
        showToast('Generated ' + (res.data.count || 0) + ' rent demands for ' + bMonth);
        closeModal('modal-generate-rent');
        loadRentRoll();
        loadDashboard();
      }
    });
  };

  // Form Pay Rent
  document.getElementById('form-pay-rent').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      rentId: document.getElementById('pay-rent-id').value,
      paidAmount: document.getElementById('pay-rent-amount').value,
      paymentDate: document.getElementById('pay-rent-date').value,
      paymentRef: document.getElementById('pay-rent-ref').value
    };
    callApi('rentroll.recordPayment', data).then(function(res) {
      if (res && res.ok) {
        showToast('Recorded payment for ' + data.rentId);
        closeModal('modal-pay-rent');
        loadRentRoll();
        loadDashboard();
      }
    });
  };

  // Form Settle Deposit
  document.getElementById('form-settle-deposit').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      depositId: document.getElementById('settle-dep-id').value,
      deductionDamages: document.getElementById('settle-dep-damages').value,
      deductionUnpaidRent: document.getElementById('settle-dep-unpaid').value,
      refundDate: document.getElementById('settle-dep-date').value,
      refundRef: document.getElementById('settle-dep-ref').value
    };
    callApi('deposits.settle', data).then(function(res) {
      if (res && res.ok) {
        showToast('Settled security deposit escrow.');
        closeModal('modal-settle-deposit');
        loadDeposits();
      }
    });
  };

  // Form Maintenance
  document.getElementById('form-maintenance').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      propertyId: document.getElementById('maint-prop-select').value,
      category: document.getElementById('maint-category').value,
      reportedDate: document.getElementById('maint-date').value,
      description: document.getElementById('maint-desc').value,
      vendorName: document.getElementById('maint-vendor').value,
      repairCost: document.getElementById('maint-cost').value,
      borneBy: document.getElementById('maint-borne').value
    };
    callApi('maintenance.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Maintenance ticket created.');
        closeModal('modal-maintenance');
        document.getElementById('form-maintenance').reset();
        loadMaintenance();
        loadDashboard();
      }
    });
  };

  // Seed Data Button
  document.getElementById('btn-settings-seed').onclick = function() {
    if (!confirm('Re-seed sample property, lease, and rent roll records?')) return;
    callApi('admin.seed', {}).then(function(res) {
      if (res && res.ok) {
        showToast('Sample data seeded successfully.');
        loadDashboard();
      }
    });
  };

  // WhatsApp Select change
  document.getElementById('wa-lease-select').onchange = function() {
    loadWhatsAppTemplates(this.value);
  };

  // Filter Listeners
  document.getElementById('filter-property-type').onchange = loadProperties;
  document.getElementById('filter-property-status').onchange = loadProperties;
  document.getElementById('search-properties').oninput = loadProperties;

  document.getElementById('filter-lease-stage').onchange = loadLeases;
  document.getElementById('search-leases').oninput = loadLeases;

  document.getElementById('filter-rent-status').onchange = loadRentRoll;
  document.getElementById('search-rentroll').oninput = loadRentRoll;

  document.getElementById('filter-maintenance-category').onchange = loadMaintenance;
  document.getElementById('filter-maintenance-status').onchange = loadMaintenance;

  // Boot
  try {
    var rawBoot = document.body.dataset.boot;
    if (rawBoot && rawBoot !== 'null' && rawBoot !== 'undefined') {
      var boot = JSON.parse(rawBoot);
      if (boot && boot.user) {
        APP_STATE.user = boot.user;
        document.getElementById('nav-user-email').textContent = boot.user.email || 'user@example.com';
        document.getElementById('nav-user-role').textContent = (boot.user.role || 'NONE').toUpperCase();
      }
    }
  } catch (err) {}

  loadDashboard();
  loadProperties();
  loadLeases();
});
</script>
</body>
</html>`;

const targetFile = path.join(APP_ROOT, 'src/Index.html');
fs.writeFileSync(targetFile, htmlContent, 'utf8');
console.log(`Successfully generated ${targetFile} (${Math.round(htmlContent.length / 1024)} KB)`);
