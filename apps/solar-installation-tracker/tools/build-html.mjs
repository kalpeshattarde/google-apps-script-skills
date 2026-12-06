import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AKcelerateHQ Solar EPC Installation &amp; AMC Maintenance Tracker</title>
<style>
/* Reset & Base */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --primary: #f59e0b;
  --primary-hover: #d97706;
  --primary-glow: rgba(245, 158, 11, 0.25);
  --accent: #0f172a;
  --accent-hover: #1e293b;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --border: #e2e8f0;
  --border-focus: #f59e0b;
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
  --border-focus: #f59e0b;
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --primary-glow: rgba(245, 158, 11, 0.2);
}
body {
  font-family: var(--font-family);
  background-color: var(--bg);
  color: var(--text);
  line-height: 1.5;
  display: flex;
  min-height: 100vh;
}

/* Sidebar Navigation */
.app-sidebar {
  width: 260px;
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
.sidebar-header {
  padding: 20px 24px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-icon {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  background: linear-gradient(135deg, #f59e0b 0%, #b45309 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 18px;
  box-shadow: 0 2px 6px rgba(245, 158, 11, 0.35);
}
.brand-text {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.2;
}
.brand-sub {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-muted);
}
.sidebar-nav {
  padding: 16px 12px;
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nav-item:hover {
  background-color: var(--bg);
  color: var(--text);
}
.nav-item.active {
  background-color: var(--primary);
  color: #ffffff;
  font-weight: 600;
  box-shadow: var(--shadow-sm);
}
.nav-item .icon {
  font-size: 16px;
  width: 20px;
  text-align: center;
}
.sidebar-footer {
  padding: 16px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.user-info {
  display: flex;
  flex-direction: column;
}
.user-email {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  max-width: 140px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.user-role {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: capitalize;
}
.theme-btn {
  background: none;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  padding: 6px 10px;
  cursor: pointer;
  font-size: 12px;
}

/* Main Content Area */
.app-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-y: auto;
}
.top-header {
  background-color: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 16px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 10;
}
.top-header h1 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
}
.header-actions {
  display: flex;
  gap: 10px;
}

/* Common Components */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 600;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.15s ease;
  text-decoration: none;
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
.btn-outline {
  border-color: var(--border);
  background: transparent;
  color: var(--text);
}
.btn-sm {
  padding: 4px 10px;
  font-size: 12px;
}

.view-section {
  display: none;
  padding: 28px;
}
.view-section.active {
  display: block;
}

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}
.kpi-card {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 20px;
  box-shadow: var(--shadow-sm);
  border-left: 4px solid var(--primary);
}
.kpi-card.blue { border-left-color: var(--info); }
.kpi-card.green { border-left-color: var(--success); }
.kpi-card.amber { border-left-color: var(--warning); }
.kpi-card.purple { border-left-color: #8b5cf6; }
.kpi-card.red { border-left-color: var(--danger); }
.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
}
.kpi-value {
  font-size: 26px;
  font-weight: 800;
  color: var(--text);
  line-height: 1;
}
.kpi-sub {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 6px;
}

/* Section Header & Toolbar */
.section-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}
.filter-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.search-input, .select-input {
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background-color: var(--surface);
  color: var(--text);
  font-size: 13px;
  outline: none;
}
.search-input:focus, .select-input:focus {
  border-color: var(--border-focus);
}

/* Tables */
.table-container {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}
.data-table th {
  background-color: var(--bg);
  color: var(--text-muted);
  font-weight: 600;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}
.data-table td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  vertical-align: middle;
}
.data-table tr:last-child td {
  border-bottom: none;
}
.data-table tr:hover td {
  background-color: rgba(245, 158, 11, 0.02);
}

/* Badges */
.badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}
.badge-green { background-color: #d1fae5; color: #065f46; }
.badge-amber { background-color: #fef3c7; color: #92400e; }
.badge-blue { background-color: #e0f2fe; color: #0369a1; }
.badge-purple { background-color: #ede9fe; color: #5b21b6; }
.badge-gray { background-color: #f1f5f9; color: #475569; }
.badge-red { background-color: #fee2e2; color: #991b1b; }

/* Modals */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(2px);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
}
.modal-overlay.active {
  display: flex;
}
.modal-content {
  background-color: var(--surface);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  width: 100%;
  max-width: 580px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
}
.modal-header {
  padding: 18px 24px;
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
  font-size: 20px;
  cursor: pointer;
  color: var(--text-muted);
}
.modal-body {
  padding: 24px;
}
.form-group {
  margin-bottom: 16px;
}
.form-group label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
}
.form-control {
  width: 100%;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background-color: var(--bg);
  color: var(--text);
  font-size: 13.5px;
  outline: none;
}
.form-control:focus {
  border-color: var(--border-focus);
}
.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.modal-footer {
  padding: 16px 24px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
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
</head>
<body data-boot="<?= bootJson ?>">

<aside class="app-sidebar">
  <div class="sidebar-header">
    <div class="brand-icon">☀️</div>
    <div>
      <div class="brand-text">Solar EPC &amp; AMC Desk</div>
      <div class="brand-sub">AKcelerateHQ CleanTech</div>
    </div>
  </div>

  <nav class="sidebar-nav">
    <a class="nav-item active" data-view="dashboard">
      <span class="icon">📊</span>
      <span>Operations Dashboard</span>
    </a>
    <a class="nav-item" data-view="projects">
      <span class="icon">☀️</span>
      <span>Solar Projects</span>
    </a>
    <a class="nav-item" data-view="netmetering">
      <span class="icon">⚡</span>
      <span>DISCOM Net Metering</span>
    </a>
    <a class="nav-item" data-view="equipment">
      <span class="icon">📦</span>
      <span>Equipment &amp; BOM</span>
    </a>
    <a class="nav-item" data-view="amc">
      <span class="icon">🛡️</span>
      <span>AMC Contracts</span>
    </a>
    <a class="nav-item" data-view="maintenance">
      <span class="icon">🔧</span>
      <span>Maintenance Visits</span>
    </a>
    <a class="nav-item" data-view="settings">
      <span class="icon">⚙️</span>
      <span>Settings &amp; Tools</span>
    </a>
  </nav>

  <div class="sidebar-footer">
    <div class="user-info">
      <span class="user-email" id="nav-user-email">admin@example.com</span>
      <span class="user-role" id="nav-user-role">ADMIN</span>
    </div>
    <button class="theme-btn" id="theme-toggle">🌓</button>
  </div>
</aside>

<main class="app-main">
  <header class="top-header">
    <h1 id="page-heading">Solar EPC &amp; AMC Executive Cockpit</h1>
    <div class="header-actions">
      <button class="btn btn-secondary btn-sm" id="btn-quick-new-netmeter">+ Net Metering</button>
      <button class="btn btn-primary btn-sm" id="btn-quick-new-project">+ New Project</button>
    </div>
  </header>

  <!-- VIEW: DASHBOARD -->
  <section class="view-section active" id="view-dashboard">
    <div class="kpi-grid">
      <div class="kpi-card amber">
        <div class="kpi-label">Active Projects</div>
        <div class="kpi-value" id="kpi-active-projects">0</div>
        <div class="kpi-sub">Installation pipeline</div>
      </div>
      <div class="kpi-card blue">
        <div class="kpi-label">Total Capacity</div>
        <div class="kpi-value" id="kpi-total-kw">0 kW</div>
        <div class="kpi-sub">Aggregated portfolio</div>
      </div>
      <div class="kpi-card green">
        <div class="kpi-label">Commissioned</div>
        <div class="kpi-value" id="kpi-commissioned-kw">0 kW</div>
        <div class="kpi-sub">Synchronized to grid</div>
      </div>
      <div class="kpi-card purple">
        <div class="kpi-label">Pending Inspections</div>
        <div class="kpi-value" id="kpi-pending-inspections">0</div>
        <div class="kpi-sub">DISCOM Joint Inspections</div>
      </div>
      <div class="kpi-card blue">
        <div class="kpi-label">Active AMC Contracts</div>
        <div class="kpi-value" id="kpi-active-amc">0</div>
        <div class="kpi-sub">Quarterly cleaning coverage</div>
      </div>
      <div class="kpi-card red">
        <div class="kpi-label">Pending Visits</div>
        <div class="kpi-value" id="kpi-pending-visits">0</div>
        <div class="kpi-sub">Service or issues flagged</div>
      </div>
    </div>

    <div style="margin-bottom: 24px;">
      <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 12px;">Active Solar Installations</h2>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Project ID</th>
              <th>Customer</th>
              <th>Capacity</th>
              <th>Type</th>
              <th>Net Cost</th>
              <th>Stage</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="table-dash-projects">
            <tr><td colspan="7" style="text-align: center; color: var(--text-muted);">Loading projects...</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div>
      <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 12px;">Pending DISCOM Net Metering Inspections</h2>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>NM ID</th>
              <th>Project</th>
              <th>DISCOM Name</th>
              <th>Consumer CA</th>
              <th>Application No</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="table-dash-netmetering">
            <tr><td colspan="7" style="text-align: center; color: var(--text-muted);">Loading net metering status...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- VIEW: PROJECTS -->
  <section class="view-section" id="view-projects">
    <div class="section-toolbar">
      <div class="filter-group">
        <input type="text" class="search-input" id="search-projects" placeholder="Search customer, ID, phone..." style="width: 240px;">
        <select class="select-input" id="filter-project-stage">
          <option value="">All Stages</option>
          <option value="Survey &amp; Design">Survey &amp; Design</option>
          <option value="Net Metering Application">Net Metering Application</option>
          <option value="Structure &amp; Module Installation">Structure &amp; Module Installation</option>
          <option value="Inverter &amp; Electrical Wiring">Inverter &amp; Electrical Wiring</option>
          <option value="DISCOM Inspection &amp; Meter Sync">DISCOM Inspection &amp; Meter Sync</option>
          <option value="Commissioned &amp; Handed Over">Commissioned &amp; Handed Over</option>
        </select>
      </div>
      <button class="btn btn-primary" id="btn-create-project-modal">+ New Solar Project</button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Customer</th>
            <th>Phone</th>
            <th>Capacity</th>
            <th>Type</th>
            <th>Phase</th>
            <th>Net Cost</th>
            <th>Stage</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="table-projects-list">
          <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading solar projects...</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- VIEW: NET METERING -->
  <section class="view-section" id="view-netmetering">
    <div class="section-toolbar">
      <div class="filter-group">
        <select class="select-input" id="filter-nm-status">
          <option value="">All Feasibility Statuses</option>
          <option value="Applied">Applied</option>
          <option value="Sanction Approved">Sanction Approved</option>
          <option value="Work Completion Submitted">Work Completion Submitted</option>
          <option value="Joint Inspection Scheduled">Joint Inspection Scheduled</option>
          <option value="Net Meter Installed &amp; Synchronized">Net Meter Installed &amp; Synchronized</option>
        </select>
      </div>
      <button class="btn btn-primary" id="btn-create-nm-modal">+ Add Net Meter Record</button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Project ID</th>
            <th>DISCOM</th>
            <th>Consumer No</th>
            <th>Application No</th>
            <th>Status</th>
            <th>Meter Serial</th>
            <th>Sync Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="table-netmetering-list">
          <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading net metering records...</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- VIEW: EQUIPMENT BOM -->
  <section class="view-section" id="view-equipment">
    <div class="section-toolbar">
      <div></div>
      <button class="btn btn-primary" id="btn-create-equipment-modal">+ Log Equipment BOM</button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Project ID</th>
            <th>Category</th>
            <th>Make / Brand</th>
            <th>Model / Rating</th>
            <th>Serial / Barcode</th>
            <th>Qty</th>
            <th>Warranty</th>
          </tr>
        </thead>
        <tbody id="table-equipment-list">
          <tr><td colspan="8" style="text-align: center; color: var(--text-muted);">Loading equipment BOM...</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- VIEW: AMC CONTRACTS -->
  <section class="view-section" id="view-amc">
    <div class="section-toolbar">
      <div></div>
      <button class="btn btn-primary" id="btn-create-amc-modal">+ New AMC Contract</button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>AMC ID</th>
            <th>Project ID</th>
            <th>Years</th>
            <th>Annual Fee</th>
            <th>Cleaning Frequency</th>
            <th>Next Scheduled</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="table-amc-list">
          <tr><td colspan="8" style="text-align: center; color: var(--text-muted);">Loading AMC contracts...</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- VIEW: MAINTENANCE VISITS -->
  <section class="view-section" id="view-maintenance">
    <div class="section-toolbar">
      <div></div>
      <button class="btn btn-primary" id="btn-create-maintenance-modal">+ Record Maintenance Visit</button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>Visit ID</th>
            <th>AMC ID</th>
            <th>Project ID</th>
            <th>Visit Date</th>
            <th>Technician</th>
            <th>Task Type</th>
            <th>Earthing (Ohms)</th>
            <th>Generation MTD</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody id="table-maintenance-list">
          <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading maintenance visits...</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- VIEW: SETTINGS -->
  <section class="view-section" id="view-settings">
    <div style="max-width: 650px;">
      <h2 style="font-size: 16px; font-weight: 700; margin-bottom: 16px;">Solar EPC Platform Settings</h2>
      <div style="background-color: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 20px; margin-bottom: 20px;">
        <h3 style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">PM Surya Ghar &amp; Subsidies Standard</h3>
        <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5; margin-bottom: 14px;">
          Calculates net customer investment by factoring standard rooftop subsidy guidelines (e.g. ₹30,000 for 1 kW, ₹60,000 for 2 kW, ₹78,000 for 3 kW and above).
        </p>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-settings-seed">Seed Realistic Demo Plant Data</button>
      </div>
    </div>
  </section>
</main>

<!-- MODAL: NEW SOLAR PROJECT -->
<div class="modal-overlay" id="modal-project">
  <div class="modal-content">
    <div class="modal-header">
      <h3>New Solar Installation Project</h3>
      <button class="modal-close" onclick="closeModal('modal-project')">&times;</button>
    </div>
    <form id="form-project">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Customer Name *</label>
            <input type="text" class="form-control" id="p-customer" required placeholder="e.g. Vikram Singhania">
          </div>
          <div class="form-group">
            <label>Phone Number *</label>
            <input type="text" class="form-control" id="p-phone" required placeholder="e.g. 9820112233">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Email Address</label>
            <input type="email" class="form-control" id="p-email" placeholder="customer@example.com">
          </div>
          <div class="form-group">
            <label>Plant Capacity (kW) *</label>
            <input type="number" step="0.5" class="form-control" id="p-kw" required placeholder="e.g. 5.5">
          </div>
        </div>
        <div class="form-group">
          <label>Site Address &amp; Roof Description</label>
          <input type="text" class="form-control" id="p-address" placeholder="e.g. B-42, Gulmohar Enclave, Juhu, Mumbai">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Plant Type</label>
            <select class="form-control" id="p-type">
              <option value="Residential Rooftop">Residential Rooftop</option>
              <option value="Commercial Rooftop">Commercial Rooftop</option>
              <option value="Industrial Ground Mount">Industrial Ground Mount</option>
              <option value="Agricultural Solar Pump">Agricultural Solar Pump</option>
            </select>
          </div>
          <div class="form-group">
            <label>Grid Phase</label>
            <select class="form-control" id="p-phase">
              <option value="Single Phase (230V)">Single Phase (230V)</option>
              <option value="Three Phase (415V)">Three Phase (415V)</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Total Project Cost (₹)</label>
            <input type="number" class="form-control" id="p-cost" placeholder="e.g. 310000">
          </div>
          <div class="form-group">
            <label>Govt Subsidy Amount (₹)</label>
            <input type="number" class="form-control" id="p-subsidy" placeholder="e.g. 78000">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-project')">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Project</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: UPDATE PROJECT STAGE -->
<div class="modal-overlay" id="modal-update-stage">
  <div class="modal-content">
    <div class="modal-header">
      <h3>Advance Project Stage</h3>
      <button class="modal-close" onclick="closeModal('modal-update-stage')">&times;</button>
    </div>
    <form id="form-update-stage">
      <div class="modal-body">
        <input type="hidden" id="upd-stage-project-id">
        <div class="form-group">
          <label>New Stage</label>
          <select class="form-control" id="upd-stage-select">
            <option value="Survey &amp; Design">Survey &amp; Design</option>
            <option value="Net Metering Application">Net Metering Application</option>
            <option value="Structure &amp; Module Installation">Structure &amp; Module Installation</option>
            <option value="Inverter &amp; Electrical Wiring">Inverter &amp; Electrical Wiring</option>
            <option value="DISCOM Inspection &amp; Meter Sync">DISCOM Inspection &amp; Meter Sync</option>
            <option value="Commissioned &amp; Handed Over">Commissioned &amp; Handed Over</option>
          </select>
        </div>
        <p style="font-size: 12px; color: var(--text-muted); margin-top: 8px;">
          Note: Transition to Commissioned requires synchronized DISCOM bi-directional net meter record with serial number.
        </p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-update-stage')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Stage</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: NEW NET METERING -->
<div class="modal-overlay" id="modal-netmetering">
  <div class="modal-content">
    <div class="modal-header">
      <h3>DISCOM Net Metering Record</h3>
      <button class="modal-close" onclick="closeModal('modal-netmetering')">&times;</button>
    </div>
    <form id="form-netmetering">
      <div class="modal-body">
        <div class="form-group">
          <label>Solar Project *</label>
          <select class="form-control" id="nm-project-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>DISCOM Utility Name *</label>
            <input type="text" class="form-control" id="nm-discom" required placeholder="e.g. Tata Power / BESCOM">
          </div>
          <div class="form-group">
            <label>Consumer CA / Account No</label>
            <input type="text" class="form-control" id="nm-consumer" placeholder="e.g. 900001234567">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Application Number</label>
            <input type="text" class="form-control" id="nm-appno" placeholder="e.g. TPM-SOL-2026-4412">
          </div>
          <div class="form-group">
            <label>Feasibility Status</label>
            <select class="form-control" id="nm-status">
              <option value="Applied">Applied</option>
              <option value="Sanction Approved">Sanction Approved</option>
              <option value="Work Completion Submitted">Work Completion Submitted</option>
              <option value="Joint Inspection Scheduled">Joint Inspection Scheduled</option>
              <option value="Net Meter Installed &amp; Synchronized">Net Meter Installed &amp; Synchronized</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Bi-directional Meter Serial No</label>
            <input type="text" class="form-control" id="nm-serial" placeholder="e.g. LNT-BI-2026-9812">
          </div>
          <div class="form-group">
            <label>Synchronization Date</label>
            <input type="date" class="form-control" id="nm-syncdate">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-netmetering')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Net Meter</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: NEW EQUIPMENT -->
<div class="modal-overlay" id="modal-equipment">
  <div class="modal-content">
    <div class="modal-header">
      <h3>Log Equipment BOM &amp; Serial</h3>
      <button class="modal-close" onclick="closeModal('modal-equipment')">&times;</button>
    </div>
    <form id="form-equipment">
      <div class="modal-body">
        <div class="form-group">
          <label>Solar Project *</label>
          <select class="form-control" id="eq-project-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Category *</label>
            <select class="form-control" id="eq-category">
              <option value="Solar PV Modules">Solar PV Modules</option>
              <option value="Solar On-Grid Inverter">Solar On-Grid Inverter</option>
              <option value="Mounting Structure">Mounting Structure</option>
              <option value="ACDB / DCDB Box">ACDB / DCDB Box</option>
              <option value="Lightning Arrestor &amp; Earthing">Lightning Arrestor &amp; Earthing</option>
            </select>
          </div>
          <div class="form-group">
            <label>Make / Brand</label>
            <input type="text" class="form-control" id="eq-make" placeholder="e.g. Waaree / Sungrow">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Model / Rating</label>
            <input type="text" class="form-control" id="eq-model" placeholder="e.g. 550W Bifacial Mono PERC">
          </div>
          <div class="form-group">
            <label>Serial Number / Barcode *</label>
            <input type="text" class="form-control" id="eq-serial" required placeholder="e.g. WAR-550-2026-881920">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Quantity</label>
            <input type="number" class="form-control" id="eq-qty" value="1">
          </div>
          <div class="form-group">
            <label>Warranty (Years)</label>
            <input type="number" class="form-control" id="eq-warranty" value="25">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-equipment')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Equipment</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: NEW AMC -->
<div class="modal-overlay" id="modal-amc">
  <div class="modal-content">
    <div class="modal-header">
      <h3>New AMC Maintenance Contract</h3>
      <button class="modal-close" onclick="closeModal('modal-amc')">&times;</button>
    </div>
    <form id="form-amc">
      <div class="modal-body">
        <div class="form-group">
          <label>Solar Project *</label>
          <select class="form-control" id="amc-project-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Contract Period (Years)</label>
            <input type="number" class="form-control" id="amc-years" value="1">
          </div>
          <div class="form-group">
            <label>Annual Fee (₹)</label>
            <input type="number" class="form-control" id="amc-fee" placeholder="e.g. 12000">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Cleaning Frequency</label>
            <select class="form-control" id="amc-frequency">
              <option value="Quarterly">Quarterly</option>
              <option value="Bi-Monthly">Bi-Monthly</option>
              <option value="Monthly">Monthly</option>
            </select>
          </div>
          <div class="form-group">
            <label>First Scheduled Date</label>
            <input type="date" class="form-control" id="amc-date">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-amc')">Cancel</button>
        <button type="submit" class="btn btn-primary">Create AMC</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: NEW MAINTENANCE VISIT -->
<div class="modal-overlay" id="modal-maintenance">
  <div class="modal-content">
    <div class="modal-header">
      <h3>Record Maintenance Visit</h3>
      <button class="modal-close" onclick="closeModal('modal-maintenance')">&times;</button>
    </div>
    <form id="form-maintenance">
      <div class="modal-body">
        <div class="form-group">
          <label>Solar Project *</label>
          <select class="form-control" id="maint-project-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Visit Date</label>
            <input type="date" class="form-control" id="maint-date" required>
          </div>
          <div class="form-group">
            <label>Technician Name</label>
            <input type="text" class="form-control" id="maint-technician" placeholder="e.g. Sanjay Rawat">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Task Type</label>
            <select class="form-control" id="maint-task">
              <option value="Quarterly Panel Cleaning &amp; Washing">Quarterly Panel Cleaning &amp; Washing</option>
              <option value="Inverter Diagnostic &amp; Heatsink Check">Inverter Diagnostic &amp; Heatsink Check</option>
              <option value="DC String Voltage &amp; Current Test">DC String Voltage &amp; Current Test</option>
              <option value="Earthing Pit Resistance Test">Earthing Pit Resistance Test</option>
            </select>
          </div>
          <div class="form-group">
            <label>Earthing Resistance (Ohms)</label>
            <input type="number" step="0.1" class="form-control" id="maint-ohms" value="2.4">
          </div>
        </div>
        <div class="form-group">
          <label>Units Generated MTD (kWh)</label>
          <input type="number" class="form-control" id="maint-kwh" placeholder="e.g. 680">
        </div>
        <div class="form-group">
          <label>Observations &amp; Fault Findings</label>
          <input type="text" class="form-control" id="maint-obs" placeholder="Panels washed, inverter output verified.">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" onclick="closeModal('modal-maintenance')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Visit</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL: WHATSAPP NOTICES -->
<div class="modal-overlay" id="modal-whatsapp">
  <div class="modal-content">
    <div class="modal-header">
      <h3>Send WhatsApp Notice</h3>
      <button class="modal-close" onclick="closeModal('modal-whatsapp')">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label>Select Project</label>
        <select class="form-control" id="wa-project-select"></select>
      </div>
      <div class="form-group">
        <label>Select Message Template</label>
        <select class="form-control" id="wa-template-select">
          <option value="feasibility">Site Feasibility &amp; Capacity Proposal</option>
          <option value="netMetering">DISCOM Net Metering Application Update</option>
          <option value="commissioned">Plant Commissioned &amp; Grid Synchronization</option>
          <option value="amcReport">AMC Maintenance Service Completion Report</option>
        </select>
      </div>
      <div class="form-group">
        <label>Draft Preview</label>
        <textarea class="form-control" id="wa-preview" rows="5" readonly style="font-size: 12.5px;"></textarea>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline" onclick="closeModal('modal-whatsapp')">Close</button>
      <a href="#" target="_blank" class="btn btn-primary" id="wa-send-btn">Open in WhatsApp</a>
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
  banner.style.background = '#fef3c7';
  banner.style.border = '1px solid #f59e0b';
  banner.style.borderRadius = '6px';
  banner.style.color = '#92400e';
  banner.style.fontSize = '12px';
  banner.textContent = 'Not connected to Google Apps Script. Open localindex.html in this app folder for the local preview, or copy the published template.';
  document.body.prepend(banner);
}

// State
var APP_STATE = {
  user: { email: 'admin@example.com', role: 'admin' },
  projects: [],
  netmetering: [],
  equipment: [],
  amc: [],
  maintenance: [],
  kpis: {}
};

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
    dashboard: 'Solar EPC & AMC Executive Cockpit',
    projects: 'Solar Rooftop & Ground-Mount Projects',
    netmetering: 'DISCOM Net Metering Lifecycles',
    equipment: 'Equipment BOM & Serial Barcodes',
    amc: 'Annual Maintenance Contracts (AMC)',
    maintenance: 'Preventive Maintenance & Inspection Visits',
    settings: 'CleanTech Platform Settings'
  };
  var heading = document.getElementById('page-heading');
  if (heading && titles[viewName]) heading.textContent = titles[viewName];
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

    document.getElementById('kpi-active-projects').textContent = kpis.activeProjectsCount || 0;
    document.getElementById('kpi-total-kw').textContent = (kpis.totalCapacityKw || 0) + ' kW';
    document.getElementById('kpi-commissioned-kw').textContent = (kpis.commissionedCapacityKw || 0) + ' kW';
    document.getElementById('kpi-pending-inspections').textContent = kpis.pendingInspectionsCount || 0;
    document.getElementById('kpi-active-amc').textContent = kpis.activeAmcCount || 0;
    document.getElementById('kpi-pending-visits').textContent = kpis.pendingVisitsCount || 0;

    var tbodyProj = document.getElementById('table-dash-projects');
    if (data.recentProjects && data.recentProjects.length > 0) {
      tbodyProj.innerHTML = data.recentProjects.map(function(p) {
        return '<tr>' +
          '<td><strong>' + p.id + '</strong></td>' +
          '<td>' + p.customerName + '</td>' +
          '<td>' + p.plantCapacityKw + ' kW</td>' +
          '<td>' + p.plantType + '</td>' +
          '<td>' + formatINR(p.netCustomerCost) + '</td>' +
          '<td><span class="badge badge-amber">' + p.stage + '</span></td>' +
          '<td><button class="btn btn-outline btn-sm" onclick="promptUpdateStage(\\'' + p.id + '\\')">Advance</button></td>' +
          '</tr>';
      }).join('');
    } else {
      tbodyProj.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No active solar projects found.</td></tr>';
    }

    var tbodyNM = document.getElementById('table-dash-netmetering');
    if (data.pendingInspections && data.pendingInspections.length > 0) {
      tbodyNM.innerHTML = data.pendingInspections.map(function(nm) {
        return '<tr>' +
          '<td><strong>' + nm.id + '</strong></td>' +
          '<td>' + nm.projectId + '</td>' +
          '<td>' + nm.discomName + '</td>' +
          '<td>' + (nm.consumerNumber || 'NA') + '</td>' +
          '<td>' + (nm.applicationNumber || 'NA') + '</td>' +
          '<td><span class="badge badge-purple">' + nm.feasibilityStatus + '</span></td>' +
          '<td><button class="btn btn-outline btn-sm" onclick="switchView(\\'' + 'netmetering' + '\\')">View</button></td>' +
          '</tr>';
      }).join('');
    } else {
      tbodyNM.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No pending DISCOM inspections.</td></tr>';
    }
  });
}

function loadProjects() {
  var stage = document.getElementById('filter-project-stage').value;
  var search = document.getElementById('search-projects').value;
  callApi('projects.list', { stage: stage, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.projects = res.data.projects || [];
    var tbody = document.getElementById('table-projects-list');
    if (APP_STATE.projects.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No solar projects found.</td></tr>';
      return;
    }
    tbody.innerHTML = APP_STATE.projects.map(function(p) {
      var badgeClass = p.stage === 'Commissioned & Handed Over' ? 'badge-green' : 'badge-amber';
      return '<tr>' +
        '<td><strong>' + p.id + '</strong></td>' +
        '<td>' + p.customerName + '<br><small style="color:var(--text-muted);">' + p.siteAddress + '</small></td>' +
        '<td>' + p.phone + '</td>' +
        '<td><strong>' + p.plantCapacityKw + ' kW</strong></td>' +
        '<td>' + p.plantType + '</td>' +
        '<td>' + p.phase + '</td>' +
        '<td>' + formatINR(p.netCustomerCost) + '<br><small style="color:var(--text-muted);">Subsidy: ' + formatINR(p.subsidyAmount) + '</small></td>' +
        '<td><span class="badge ' + badgeClass + '">' + p.stage + '</span></td>' +
        '<td>' +
          '<button class="btn btn-outline btn-sm" onclick="promptUpdateStage(\\'' + p.id + '\\')" style="margin-right:4px;">Stage</button>' +
          '<button class="btn btn-secondary btn-sm" onclick="openWhatsAppModal(\\'' + p.id + '\\')">WA</button>' +
        '</td>' +
        '</tr>';
    }).join('');

    populateProjectDropdowns(APP_STATE.projects);
  });
}

function populateProjectDropdowns(projects) {
  var selects = ['nm-project-select', 'eq-project-select', 'amc-project-select', 'maint-project-select', 'wa-project-select'];
  selects.forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = projects.map(function(p) {
      return '<option value="' + p.id + '">' + p.id + ' — ' + p.customerName + ' (' + p.plantCapacityKw + ' kW)</option>';
    }).join('');
  });
}

function loadNetMetering() {
  var status = document.getElementById('filter-nm-status').value;
  callApi('netmetering.list', { feasibilityStatus: status }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.netmetering = res.data.netMetering || [];
    var tbody = document.getElementById('table-netmetering-list');
    if (APP_STATE.netmetering.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No net metering records found.</td></tr>';
      return;
    }
    tbody.innerHTML = APP_STATE.netmetering.map(function(nm) {
      var badgeClass = nm.feasibilityStatus === 'Net Meter Installed & Synchronized' ? 'badge-green' : 'badge-purple';
      return '<tr>' +
        '<td><strong>' + nm.id + '</strong></td>' +
        '<td>' + nm.projectId + '</td>' +
        '<td>' + nm.discomName + '</td>' +
        '<td>' + (nm.consumerNumber || 'NA') + '</td>' +
        '<td>' + (nm.applicationNumber || 'NA') + '</td>' +
        '<td><span class="badge ' + badgeClass + '">' + nm.feasibilityStatus + '</span></td>' +
        '<td>' + (nm.netMeterSerialNo || '<em style="color:var(--text-muted);">Pending</em>') + '</td>' +
        '<td>' + (nm.syncDate || '<em style="color:var(--text-muted);">Unsynchronized</em>') + '</td>' +
        '<td><button class="btn btn-outline btn-sm" onclick="promptSyncNetMeter(\\'' + nm.id + '\\')">Sync</button></td>' +
        '</tr>';
    }).join('');
  });
}

function loadEquipment() {
  callApi('equipment.list', {}).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.equipment = res.data.equipment || [];
    var tbody = document.getElementById('table-equipment-list');
    if (APP_STATE.equipment.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No equipment BOM recorded.</td></tr>';
      return;
    }
    tbody.innerHTML = APP_STATE.equipment.map(function(eq) {
      return '<tr>' +
        '<td><strong>' + eq.id + '</strong></td>' +
        '<td>' + eq.projectId + '</td>' +
        '<td><span class="badge badge-blue">' + eq.category + '</span></td>' +
        '<td>' + eq.makeBrand + '</td>' +
        '<td>' + eq.modelRating + '</td>' +
        '<td><code>' + eq.serialNumber + '</code></td>' +
        '<td>' + eq.quantity + '</td>' +
        '<td>' + eq.warrantyYears + ' yrs</td>' +
        '</tr>';
    }).join('');
  });
}

function loadAMC() {
  callApi('amc.list', {}).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.amc = res.data.amc || [];
    var tbody = document.getElementById('table-amc-list');
    if (APP_STATE.amc.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No AMC contracts found.</td></tr>';
      return;
    }
    tbody.innerHTML = APP_STATE.amc.map(function(a) {
      var badgeClass = a.contractStatus === 'Active' ? 'badge-green' : 'badge-amber';
      return '<tr>' +
        '<td><strong>' + a.id + '</strong></td>' +
        '<td>' + a.projectId + '</td>' +
        '<td>' + a.contractYears + ' yr</td>' +
        '<td>' + formatINR(a.annualFee) + '</td>' +
        '<td>' + a.cleaningFrequency + '</td>' +
        '<td><strong>' + a.nextScheduledDate + '</strong></td>' +
        '<td><span class="badge ' + badgeClass + '">' + a.contractStatus + '</span></td>' +
        '<td><button class="btn btn-outline btn-sm" onclick="renewAMCContract(\\'' + a.id + '\\')">Renew</button></td>' +
        '</tr>';
    }).join('');
  });
}

function loadMaintenance() {
  callApi('maintenance.list', {}).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.maintenance = res.data.maintenance || [];
    var tbody = document.getElementById('table-maintenance-list');
    if (APP_STATE.maintenance.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No maintenance visits recorded.</td></tr>';
      return;
    }
    tbody.innerHTML = APP_STATE.maintenance.map(function(v) {
      var ohmBadge = v.earthingResistanceOhms > 5.0 ? 'badge-red' : 'badge-green';
      var statusBadge = v.status === 'Completed' ? 'badge-green' : 'badge-amber';
      return '<tr>' +
        '<td><strong>' + v.id + '</strong></td>' +
        '<td>' + (v.amcId || '—') + '</td>' +
        '<td>' + v.projectId + '</td>' +
        '<td>' + v.visitDate + '</td>' +
        '<td>' + v.technicianName + '</td>' +
        '<td>' + v.taskType + '</td>' +
        '<td><span class="badge ' + ohmBadge + '">' + v.earthingResistanceOhms + ' Ω</span></td>' +
        '<td>' + (v.unitsGeneratedMtdKwh ? (v.unitsGeneratedMtdKwh + ' kWh') : '—') + '</td>' +
        '<td><span class="badge ' + statusBadge + '">' + v.status + '</span></td>' +
        '</tr>';
    }).join('');
  });
}

// User Action Helpers
function promptUpdateStage(projId) {
  document.getElementById('upd-stage-project-id').value = projId;
  openModal('modal-update-stage');
}

function promptSyncNetMeter(nmId) {
  var serial = prompt('Enter DISCOM Bi-directional Net Meter Serial Number:');
  if (!serial) return;
  callApi('netmetering.updateStatus', {
    id: nmId,
    feasibilityStatus: 'Net Meter Installed & Synchronized',
    netMeterSerialNo: serial
  }).then(function(res) {
    if (res && res.ok) {
      showToast('Net meter synchronized.');
      loadNetMetering();
      loadDashboard();
    }
  });
}

function renewAMCContract(amcId) {
  if (!confirm('Renew this AMC contract for an additional 1 year?')) return;
  callApi('amc.renew', { id: amcId, additionalYears: 1 }).then(function(res) {
    if (res && res.ok) {
      showToast('AMC contract renewed.');
      loadAMC();
      loadDashboard();
    }
  });
}

function openWhatsAppModal(projId) {
  var sel = document.getElementById('wa-project-select');
  if (sel) sel.value = projId;
  loadWhatsAppTemplates(projId);
  openModal('modal-whatsapp');
}

var currentWATemplates = null;
function loadWhatsAppTemplates(projId) {
  if (!projId) return;
  callApi('whatsapp.getTemplates', { projectId: projId }).then(function(res) {
    if (!res || !res.ok) return;
    currentWATemplates = res.data.templates;
    updateWhatsAppPreview();
  });
}

function updateWhatsAppPreview() {
  if (!currentWATemplates) return;
  var key = document.getElementById('wa-template-select').value;
  var tmpl = currentWATemplates[key];
  if (tmpl) {
    document.getElementById('wa-preview').value = tmpl.text;
    document.getElementById('wa-send-btn').href = tmpl.url;
  }
}

// Setup Event Listeners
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
  var qProj = document.getElementById('btn-quick-new-project');
  if (qProj) qProj.onclick = function() { openModal('modal-project'); };
  var qNM = document.getElementById('btn-quick-new-netmeter');
  if (qNM) qNM.onclick = function() { openModal('modal-netmetering'); };
  var cProj = document.getElementById('btn-create-project-modal');
  if (cProj) cProj.onclick = function() { openModal('modal-project'); };
  var cNM = document.getElementById('btn-create-nm-modal');
  if (cNM) cNM.onclick = function() { openModal('modal-netmetering'); };
  var cEq = document.getElementById('btn-create-equipment-modal');
  if (cEq) cEq.onclick = function() { openModal('modal-equipment'); };
  var cAmc = document.getElementById('btn-create-amc-modal');
  if (cAmc) cAmc.onclick = function() { openModal('modal-amc'); };
  var cMaint = document.getElementById('btn-create-maintenance-modal');
  if (cMaint) cMaint.onclick = function() { openModal('modal-maintenance'); };

  // Form Project
  document.getElementById('form-project').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      customerName: document.getElementById('p-customer').value,
      phone: document.getElementById('p-phone').value,
      email: document.getElementById('p-email').value,
      plantCapacityKw: document.getElementById('p-kw').value,
      siteAddress: document.getElementById('p-address').value,
      plantType: document.getElementById('p-type').value,
      phase: document.getElementById('p-phase').value,
      totalCost: document.getElementById('p-cost').value,
      subsidyAmount: document.getElementById('p-subsidy').value
    };
    callApi('projects.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Solar project created: ' + res.data.project.id);
        closeModal('modal-project');
        document.getElementById('form-project').reset();
        loadProjects();
        loadDashboard();
      }
    });
  };

  // Form Update Stage
  document.getElementById('form-update-stage').onsubmit = function(e) {
    e.preventDefault();
    var projId = document.getElementById('upd-stage-project-id').value;
    var stage = document.getElementById('upd-stage-select').value;
    callApi('projects.updateStage', { id: projId, stage: stage }).then(function(res) {
      if (res && res.ok) {
        showToast('Project stage updated to ' + stage);
        closeModal('modal-update-stage');
        loadProjects();
        loadDashboard();
      } else {
        alert('Failed: ' + (res && res.error ? (res.error.message || res.error) : 'Cannot update stage'));
      }
    }).catch(function(err) {
      alert('Validation Error: ' + err.message);
    });
  };

  // Form Net Metering
  document.getElementById('form-netmetering').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      projectId: document.getElementById('nm-project-select').value,
      discomName: document.getElementById('nm-discom').value,
      consumerNumber: document.getElementById('nm-consumer').value,
      applicationNumber: document.getElementById('nm-appno').value,
      feasibilityStatus: document.getElementById('nm-status').value,
      netMeterSerialNo: document.getElementById('nm-serial').value,
      syncDate: document.getElementById('nm-syncdate').value
    };
    callApi('netmetering.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Net metering record created.');
        closeModal('modal-netmetering');
        document.getElementById('form-netmetering').reset();
        loadNetMetering();
        loadDashboard();
      }
    });
  };

  // Form Equipment
  document.getElementById('form-equipment').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      projectId: document.getElementById('eq-project-select').value,
      category: document.getElementById('eq-category').value,
      makeBrand: document.getElementById('eq-make').value,
      modelRating: document.getElementById('eq-model').value,
      serialNumber: document.getElementById('eq-serial').value,
      quantity: document.getElementById('eq-qty').value,
      warrantyYears: document.getElementById('eq-warranty').value
    };
    callApi('equipment.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Equipment logged.');
        closeModal('modal-equipment');
        document.getElementById('form-equipment').reset();
        loadEquipment();
      }
    });
  };

  // Form AMC
  document.getElementById('form-amc').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      projectId: document.getElementById('amc-project-select').value,
      contractYears: document.getElementById('amc-years').value,
      annualFee: document.getElementById('amc-fee').value,
      cleaningFrequency: document.getElementById('amc-frequency').value,
      nextScheduledDate: document.getElementById('amc-date').value
    };
    callApi('amc.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('AMC contract activated.');
        closeModal('modal-amc');
        document.getElementById('form-amc').reset();
        loadAMC();
        loadDashboard();
      }
    });
  };

  // Form Maintenance
  document.getElementById('form-maintenance').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      projectId: document.getElementById('maint-project-select').value,
      visitDate: document.getElementById('maint-date').value,
      technicianName: document.getElementById('maint-technician').value,
      taskType: document.getElementById('maint-task').value,
      earthingResistanceOhms: document.getElementById('maint-ohms').value,
      unitsGeneratedMtdKwh: document.getElementById('maint-kwh').value,
      observations: document.getElementById('maint-obs').value
    };
    callApi('maintenance.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Maintenance visit recorded.');
        closeModal('modal-maintenance');
        document.getElementById('form-maintenance').reset();
        loadMaintenance();
        loadDashboard();
      }
    });
  };

  // Seed Button
  document.getElementById('btn-settings-seed').onclick = function() {
    if (!confirm('Seed realistic sample solar plants, net meters, equipment BOM, and AMC records?')) return;
    callApi('admin.seed', {}).then(function(res) {
      if (res && res.ok) {
        showToast('Sample solar plant records seeded.');
        loadDashboard();
        loadProjects();
        loadNetMetering();
        loadEquipment();
        loadAMC();
        loadMaintenance();
      }
    });
  };

  // WhatsApp listeners
  document.getElementById('wa-project-select').onchange = function() {
    loadWhatsAppTemplates(this.value);
  };
  document.getElementById('wa-template-select').onchange = updateWhatsAppPreview;

  // Filter listeners
  document.getElementById('filter-project-stage').onchange = loadProjects;
  document.getElementById('search-projects').oninput = loadProjects;
  document.getElementById('filter-nm-status').onchange = loadNetMetering;

  // Boot & initial loads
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
  loadProjects();
  loadNetMetering();
  loadEquipment();
  loadAMC();
  loadMaintenance();
});
</script>
</body>
</html>`;

const targetFile = path.join(APP_ROOT, 'src/Index.html');
fs.writeFileSync(targetFile, htmlContent, 'utf8');
console.log(`Successfully generated ${targetFile} (${Math.round(htmlContent.length / 1024)} KB)`);
