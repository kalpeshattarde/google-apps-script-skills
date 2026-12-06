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
<title>AKcelerateHQ Security Guard &amp; Facility Staffing Manager</title>
<style>
/* Reset & Base */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --primary: #1e3a8a;
  --primary-hover: #1e40af;
  --primary-glow: rgba(30, 58, 138, 0.25);
  --accent: #0f172a;
  --accent-hover: #1e293b;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --border: #e2e8f0;
  --border-focus: #1e3a8a;
  --text: #0f172a;
  --text-muted: #64748b;
  --text-dim: #94a3b8;
  --danger: #ef4444;
  --warning: #eab308;
  --warning-dark: #a16207;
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
  --bg: #0b1120;
  --surface: #131c31;
  --surface-raised: #1c2742;
  --border: #1e293b;
  --border-focus: #3b82f6;
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --primary-glow: rgba(59, 130, 246, 0.2);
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
  width: 38px;
  height: 38px;
  border-radius: var(--radius-sm);
  background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%);
  color: #fbbf24;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 20px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.4);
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
  max-width: 170px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.user-role {
  font-size: 10.5px;
  font-weight: 600;
  color: #10b981;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* Main Layout */
.app-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}
.app-header {
  padding: 16px 32px;
  background-color: var(--surface);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 10;
}
.header-title h1 {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
}
.header-title p {
  font-size: 12px;
  color: var(--text-muted);
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Content Container */
.content-container {
  padding: 28px 32px;
  max-width: 1400px;
  width: 100%;
  margin: 0 auto;
}
.tab-view {
  display: none;
}
.tab-view.active {
  display: block;
}

/* KPI Cards */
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
  padding: 18px 20px;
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
  width: 4px;
  height: 100%;
  background-color: var(--primary);
}
.kpi-card.gold::before { background-color: var(--warning); }
.kpi-card.success::before { background-color: var(--success); }
.kpi-card.danger::before { background-color: var(--danger); }
.kpi-card.info::before { background-color: var(--info); }
.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.kpi-value {
  font-size: 26px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.1;
}
.kpi-sub {
  font-size: 11.5px;
  color: var(--text-dim);
}

/* Cards & Panels */
.card {
  background-color: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  margin-bottom: 24px;
  overflow: hidden;
}
.card-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--surface-raised);
}
.card-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 8px;
}
.card-body {
  padding: 20px;
}

/* Tables */
.table-responsive {
  width: 100%;
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}
th {
  padding: 12px 16px;
  background-color: var(--bg);
  color: var(--text-muted);
  font-weight: 600;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  vertical-align: middle;
}
tr:hover td {
  background-color: rgba(30, 58, 138, 0.02);
}
tr:last-child td {
  border-bottom: none;
}

/* Badges */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.badge-primary { background: #dbeafe; color: #1e40af; }
.badge-success { background: #d1fae5; color: #065f46; }
.badge-warning { background: #fef3c7; color: #92400e; }
.badge-danger { background: #fee2e2; color: #991b1b; }
.badge-neutral { background: #f1f5f9; color: #475569; }

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 500;
  border-radius: var(--radius-sm);
  cursor: pointer;
  border: 1px solid transparent;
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
.btn-warning {
  background-color: var(--warning);
  color: #78350f;
  font-weight: 600;
}
.btn-warning:hover {
  background-color: #d97706;
  color: #ffffff;
}
.btn-success {
  background-color: var(--success);
  color: #ffffff;
}
.btn-danger {
  background-color: var(--danger);
  color: #ffffff;
}
.btn-sm {
  padding: 5px 10px;
  font-size: 12px;
}

/* Filters & Search Toolbar */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.toolbar-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.form-input, .form-select {
  padding: 8px 12px;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background-color: var(--surface);
  color: var(--text);
  outline: none;
  transition: border-color 0.15s ease;
}
.form-input:focus, .form-select:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 2px var(--primary-glow);
}

/* Modals */
.modal-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(2px);
  z-index: 100;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal-overlay.active {
  display: flex;
}
.modal-dialog {
  background-color: var(--surface);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--surface-raised);
}
.modal-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
}
.modal-close {
  background: none;
  border: none;
  font-size: 20px;
  color: var(--text-muted);
  cursor: pointer;
}
.modal-close:hover {
  color: var(--danger);
}
.modal-body {
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.modal-footer {
  padding: 14px 20px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  background-color: var(--surface-raised);
}
.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.form-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}
.form-help {
  font-size: 11px;
  color: var(--text-dim);
}

/* Toast */
.toast-msg {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background-color: #0f172a;
  color: #ffffff;
  padding: 12px 20px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 500;
  box-shadow: var(--shadow-lg);
  z-index: 200;
  display: none;
  border-left: 4px solid var(--warning);
}
</style>
</head>
<body>

<aside class="app-sidebar">
  <div class="sidebar-header">
    <div class="brand-icon">🛡️</div>
    <div>
      <div class="brand-text">AKcelerateHQ</div>
      <div class="brand-sub">Security &amp; Staffing Desk</div>
    </div>
  </div>

  <nav class="sidebar-nav">
    <a class="nav-item active" data-view="dashboard">
      <span class="icon">📊</span>
      <span>Operations Dashboard</span>
    </a>
    <a class="nav-item" data-view="guards">
      <span class="icon">👮</span>
      <span>Guard Force Roster</span>
    </a>
    <a class="nav-item" data-view="sites">
      <span class="icon">🏢</span>
      <span>Client Sites &amp; Posts</span>
    </a>
    <a class="nav-item" data-view="deployments">
      <span class="icon">📋</span>
      <span>Daily Shift Muster Roll</span>
    </a>
    <a class="nav-item" data-view="incidents">
      <span class="icon">🚨</span>
      <span>Security Incidents &amp; Alerts</span>
    </a>
    <a class="nav-item" data-view="invoices">
      <span class="icon">💰</span>
      <span>Staffing Billing &amp; GST</span>
    </a>
    <a class="nav-item" data-view="settings">
      <span class="icon">⚙️</span>
      <span>Settings &amp; Daily Digest</span>
    </a>
  </nav>

  <div class="sidebar-footer">
    <div class="user-info">
      <span class="user-email" id="nav-user-email">admin@example.com</span>
      <span class="user-role" id="nav-user-role">ADMIN</span>
    </div>
    <button class="btn btn-secondary btn-sm" id="theme-toggle" title="Toggle Theme">🌓</button>
  </div>
</aside>

<main class="app-main">
  <header class="app-header">
    <div class="header-title">
      <h1 id="page-title">Operations Dashboard</h1>
      <p id="page-subtitle">Real-time guard force deployment, site security muster rolls &amp; compliance</p>
    </div>
    <div class="header-actions">
      <button class="btn btn-secondary btn-sm" id="btn-quick-wa">📱 WhatsApp Notice</button>
      <button class="btn btn-primary btn-sm" id="btn-quick-guard">+ Enrol Guard</button>
      <button class="btn btn-warning btn-sm" id="btn-quick-deploy">+ Assign Shift</button>
      <button class="btn btn-danger btn-sm" id="btn-quick-incident">🚨 Log Incident</button>
    </div>
  </header>

  <div class="content-container">

    <!-- VIEW: Dashboard -->
    <section class="tab-view active" id="view-dashboard">
      <div class="kpi-grid">
        <div class="kpi-card success">
          <div class="kpi-label">Active Guards On-Duty</div>
          <div class="kpi-value" id="kpi-guards">0</div>
          <div class="kpi-sub">Verified PSARA &amp; Turnout</div>
        </div>
        <div class="kpi-card info">
          <div class="kpi-label">Client Retainer Sites</div>
          <div class="kpi-value" id="kpi-sites">0</div>
          <div class="kpi-sub">Active Facility Contracts</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Today's Duty Posts</div>
          <div class="kpi-value" id="kpi-deployments">0</div>
          <div class="kpi-sub">Scheduled Day &amp; Night Shifts</div>
        </div>
        <div class="kpi-card danger">
          <div class="kpi-label">Open Incidents</div>
          <div class="kpi-value" id="kpi-incidents">0</div>
          <div class="kpi-sub">Pending Review / Escalation</div>
        </div>
        <div class="kpi-card gold">
          <div class="kpi-label">Staffing Billed MTD</div>
          <div class="kpi-value" id="kpi-revenue">₹0</div>
          <div class="kpi-sub">Includes 18% Statutory GST</div>
        </div>
        <div class="kpi-card success">
          <div class="kpi-label">Muster Attendance Rate</div>
          <div class="kpi-value" id="kpi-attendance">100%</div>
          <div class="kpi-sub">Post Coverage Reliability</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>📋</span> Active Duty Deployments &amp; Shift Muster</div>
          <button class="btn btn-secondary btn-sm" id="btn-dash-view-shifts">View All Shifts &rarr;</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Site ID &amp; Location</th>
                <th>Guard Personnel</th>
                <th>Shift Type</th>
                <th>Post Assignment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="dashboard-deployments-tbody">
              <tr><td colspan="6" style="text-align: center; color: var(--text-muted);">Loading deployments...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>🚨</span> Urgent Security Incidents &amp; Alerts</div>
          <button class="btn btn-secondary btn-sm" id="btn-dash-view-incidents">View All Incidents &rarr;</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Incident ID</th>
                <th>Date</th>
                <th>Site</th>
                <th>Incident Nature</th>
                <th>Severity</th>
                <th>Action Taken</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="dashboard-incidents-tbody">
              <tr><td colspan="7" style="text-align: center; color: var(--text-muted);">Loading incidents...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Guard Force Roster -->
    <section class="tab-view" id="view-guards">
      <div class="toolbar">
        <div class="toolbar-group">
          <input type="text" class="form-input" id="search-guards" placeholder="Search guard name, role, PSARA..." style="width: 280px;">
          <select class="form-select" id="filter-guard-status">
            <option value="">All Statuses</option>
            <option value="Active On-Duty">Active On-Duty</option>
            <option value="On Leave">On Leave</option>
            <option value="Relieved">Relieved</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-guard">+ Enrol Guard</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="guards-table">
            <thead>
              <tr>
                <th>Guard ID</th>
                <th>Full Name</th>
                <th>Contact Phone</th>
                <th>Role &amp; Background</th>
                <th>PSARA License &amp; Aadhaar</th>
                <th>Uniform Status</th>
                <th>Daily Shift Rate</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="guards-tbody">
              <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading guard personnel...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Client Sites & Posts -->
    <section class="tab-view" id="view-sites">
      <div class="toolbar">
        <div class="toolbar-group">
          <input type="text" class="form-input" id="search-sites" placeholder="Search client name, site, address..." style="width: 280px;">
          <select class="form-select" id="filter-site-status">
            <option value="">All Retainer Statuses</option>
            <option value="Active Retainer">Active Retainer</option>
            <option value="Under Renewal">Under Renewal</option>
            <option value="Terminated">Terminated</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-site">+ Register Client Site</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="sites-table">
            <thead>
              <tr>
                <th>Site ID</th>
                <th>Client / Facility Name</th>
                <th>Site Address</th>
                <th>Contact Person &amp; Phone</th>
                <th>Day Posts</th>
                <th>Night Posts</th>
                <th>Shift Hours</th>
                <th>Monthly Rate / Guard</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="sites-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading client facilities...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Shift Muster Roll -->
    <section class="tab-view" id="view-deployments">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-deployment-site">
            <option value="">All Protected Sites</option>
          </select>
          <select class="form-select" id="filter-deployment-status">
            <option value="">All Attendance Statuses</option>
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Absent / No-Show">Absent / No-Show</option>
            <option value="Reliever Deployed">Reliever Deployed</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-warning" id="btn-add-deployment">+ Assign Shift Post</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="deployments-table">
            <thead>
              <tr>
                <th>Deployment ID</th>
                <th>Date</th>
                <th>Client Site</th>
                <th>Guard Personnel</th>
                <th>Shift Window</th>
                <th>Post Location</th>
                <th>Attendance</th>
                <th>Supervisor Remarks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="deployments-tbody">
              <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading duty shift muster...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Security Incidents -->
    <section class="tab-view" id="view-incidents">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-incident-site">
            <option value="">All Client Sites</option>
          </select>
          <select class="form-select" id="filter-incident-severity">
            <option value="">All Severities</option>
            <option value="Critical Emergency">Critical Emergency</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-danger" id="btn-add-incident">🚨 Log Incident</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="incidents-table">
            <thead>
              <tr>
                <th>Incident ID</th>
                <th>Reported Date</th>
                <th>Client Site</th>
                <th>Incident Type</th>
                <th>Severity</th>
                <th>Incident Details</th>
                <th>Action Taken</th>
                <th>Reported By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="incidents-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading security incidents...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Staffing Invoices & GST -->
    <section class="tab-view" id="view-invoices">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-invoice-site">
            <option value="">All Client Sites</option>
          </select>
          <select class="form-select" id="filter-invoice-status">
            <option value="">All Billing Statuses</option>
            <option value="Generated">Generated</option>
            <option value="Submitted to Client">Submitted to Client</option>
            <option value="Paid in Full">Paid in Full</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-invoice">+ Generate Monthly Invoice</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="invoices-table">
            <thead>
              <tr>
                <th>Invoice ID</th>
                <th>Client Site</th>
                <th>Billing Month</th>
                <th>Shifts Billed</th>
                <th>Base Amount</th>
                <th>Overtime</th>
                <th>GST (18%)</th>
                <th>Gross Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="invoices-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading staffing invoices...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Settings & Digest -->
    <section class="tab-view" id="view-settings">
      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>⚙️</span> Operational Configuration &amp; Administration</div>
        </div>
        <div class="card-body">
          <div style="display: flex; flex-direction: column; gap: 20px;">
            <div>
              <h3 style="font-size: 14px; font-weight: 700; margin-bottom: 6px;">Daily Security Briefing Digest</h3>
              <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 12px;">
                Automated 08:00 AM executive email digest summarizing active post headcount, reliever deployment status, and unresolved site security incidents.
              </p>
              <div class="badge badge-success">Trigger: Active (08:00 AM IST Daily)</div>
            </div>

            <hr style="border: none; border-top: 1px solid var(--border);">

            <div>
              <h3 style="font-size: 14px; font-weight: 700; margin-bottom: 6px;">Seed Sample Demonstration Data</h3>
              <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 12px;">
                Populate realistic PSARA guard force records, corporate and residential sites, daily duty deployments, incident reports, and monthly staffing billing.
              </p>
              <button class="btn btn-secondary" id="btn-settings-seed">🔄 Seed Realistic Staffing Records</button>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div>
</main>

<!-- MODALS -->

<!-- Modal: Enrol Guard -->
<div class="modal-overlay" id="modal-guard">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">👮 Enrol Security Guard Personnel</div>
      <button class="modal-close" data-close="modal-guard">&times;</button>
    </div>
    <form id="form-guard">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Full Name *</label>
            <input type="text" class="form-input" id="g-name" required placeholder="e.g. Havildar Rameshwar Yadav">
          </div>
          <div class="form-group">
            <label class="form-label">Contact Phone *</label>
            <input type="text" class="form-input" id="g-phone" required placeholder="e.g. 9820199881">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Aadhaar Number</label>
            <input type="text" class="form-input" id="g-aadhaar" placeholder="e.g. XXXX-XXXX-4412">
          </div>
          <div class="form-group">
            <label class="form-label">PSARA License Number</label>
            <input type="text" class="form-input" id="g-psara" placeholder="e.g. PSARA-MH-2024-9912">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Guard Operational Role</label>
            <select class="form-select" id="g-role">
              <option value="Unarmed Guard">Unarmed Guard</option>
              <option value="Armed Security Guard">Armed Security Guard</option>
              <option value="Head Guard">Head Guard</option>
              <option value="Field Patrol Supervisor">Field Patrol Supervisor</option>
              <option value="Lady Guard">Lady Guard</option>
              <option value="Bouncer">Bouncer</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Ex-Serviceman Status</label>
            <select class="form-select" id="g-exservice">
              <option value="No">No</option>
              <option value="Yes">Yes (Armed Forces / Police)</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Uniform Issued Status</label>
            <select class="form-select" id="g-uniform">
              <option value="Full Kit Issued">Full Kit Issued</option>
              <option value="Pending Boots">Pending Boots</option>
              <option value="None">None</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Daily Shift Rate (₹)</label>
            <input type="number" class="form-input" id="g-rate" value="750" min="400">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-guard">Cancel</button>
        <button type="submit" class="btn btn-primary">Enrol Guard</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Register Client Site -->
<div class="modal-overlay" id="modal-site">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">🏢 Register Client Facility Site</div>
      <button class="modal-close" data-close="modal-site">&times;</button>
    </div>
    <form id="form-site">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Client Organization Name *</label>
            <input type="text" class="form-input" id="s-client" required placeholder="e.g. Lodha Bellissimo Residences">
          </div>
          <div class="form-group">
            <label class="form-label">Facility / Site Name *</label>
            <input type="text" class="form-input" id="s-site" required placeholder="e.g. Tower A &amp; B Gated Complex">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Site Address</label>
          <input type="text" class="form-input" id="s-address" placeholder="e.g. N.M. Joshi Marg, Lower Parel, Mumbai">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Contact Person</label>
            <input type="text" class="form-input" id="s-contact" placeholder="e.g. Col. Pradeep Nair">
          </div>
          <div class="form-group">
            <label class="form-label">Contact Phone</label>
            <input type="text" class="form-input" id="s-phone" placeholder="e.g. 9820112233">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Required Guards (Day Shift)</label>
            <input type="number" class="form-input" id="s-dayguards" value="2" min="1">
          </div>
          <div class="form-group">
            <label class="form-label">Required Guards (Night Shift)</label>
            <input type="number" class="form-input" id="s-nightguards" value="2" min="1">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Shift Duration</label>
            <select class="form-select" id="s-hours">
              <option value="12">12 Hours (Standard)</option>
              <option value="8">8 Hours (3-Shift Rotation)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Billing Rate / Guard / Month (₹)</label>
            <input type="number" class="form-input" id="s-rate" value="24000" min="10000">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-site">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Client Site</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Assign Duty Deployment -->
<div class="modal-overlay" id="modal-deployment">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">📋 Assign Shift Duty Deployment</div>
      <button class="modal-close" data-close="modal-deployment">&times;</button>
    </div>
    <form id="form-deployment">
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Client Site *</label>
          <select class="form-select" id="d-site-select" required></select>
        </div>
        <div class="form-group">
          <label class="form-label">Guard Personnel *</label>
          <select class="form-select" id="d-guard-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Deployment Date</label>
            <input type="date" class="form-input" id="d-date" required>
          </div>
          <div class="form-group">
            <label class="form-label">Shift Timing</label>
            <select class="form-select" id="d-shift">
              <option value="Day Shift (08:00 - 20:00)">Day Shift (08:00 - 20:00)</option>
              <option value="Night Shift (20:00 - 08:00)">Night Shift (20:00 - 08:00)</option>
              <option value="General 8h (09:00 - 17:00)">General 8h (09:00 - 17:00)</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Post Location</label>
            <input type="text" class="form-input" id="d-location" value="Main Gate Boom Barrier">
          </div>
          <div class="form-group">
            <label class="form-label">Attendance Status</label>
            <select class="form-select" id="d-attendance">
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Absent / No-Show">Absent / No-Show</option>
              <option value="Reliever Deployed">Reliever Deployed</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Supervisor Remarks</label>
          <input type="text" class="form-input" id="d-remarks" value="Turnout verified, radio equipment checked.">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-deployment">Cancel</button>
        <button type="submit" class="btn btn-warning">Confirm Deployment</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Log Security Incident -->
<div class="modal-overlay" id="modal-incident">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">🚨 Record Security &amp; Safety Incident</div>
      <button class="modal-close" data-close="modal-incident">&times;</button>
    </div>
    <form id="form-incident">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Client Site *</label>
            <select class="form-select" id="inc-site-select" required></select>
          </div>
          <div class="form-group">
            <label class="form-label">Incident Date</label>
            <input type="date" class="form-input" id="inc-date" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Incident Type *</label>
            <select class="form-select" id="inc-type" required>
              <option value="Unauthorized Trespassing">Unauthorized Trespassing</option>
              <option value="Visitor Argument / Disturbance">Visitor Argument / Disturbance</option>
              <option value="CCTV System Offline">CCTV System Offline</option>
              <option value="Fire Alarm Trigger">Fire Alarm Trigger</option>
              <option value="Gate Barrier Damage">Gate Barrier Damage</option>
              <option value="Material Theft Attempt">Material Theft Attempt</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Severity Level *</label>
            <select class="form-select" id="inc-severity" required>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="High">High</option>
              <option value="Critical Emergency">Critical Emergency</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Incident Description &amp; Ground Evidence *</label>
          <textarea class="form-input" id="inc-details" rows="3" required placeholder="Describe what occurred, timing, and individuals involved..."></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Immediate Action Initiated</label>
          <input type="text" class="form-input" id="inc-action" value="Guard intercepted, alerted control room and secured area.">
        </div>
        <div class="form-group">
          <label class="form-label">Reported By Guard Personnel</label>
          <input type="text" class="form-input" id="inc-guard" placeholder="e.g. GRD-001 (Havildar Rameshwar Yadav)">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-incident">Cancel</button>
        <button type="submit" class="btn btn-danger">Log &amp; Alert</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Generate Staffing Invoice -->
<div class="modal-overlay" id="modal-invoice">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">💰 Generate Monthly Staffing Invoice</div>
      <button class="modal-close" data-close="modal-invoice">&times;</button>
    </div>
    <form id="form-invoice">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Client Site *</label>
            <select class="form-select" id="inv-site-select" required></select>
          </div>
          <div class="form-group">
            <label class="form-label">Billing Month *</label>
            <input type="month" class="form-input" id="inv-month" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Total Shifts Billed</label>
            <input type="number" class="form-input" id="inv-shifts" value="60" min="1">
          </div>
          <div class="form-group">
            <label class="form-label">Base Staffing Amount (₹)</label>
            <input type="number" class="form-input" id="inv-base" value="96000" min="0">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Overtime / Extra Guard Amount (₹)</label>
          <input type="number" class="form-input" id="inv-overtime" value="0" min="0">
        </div>
        <div class="notice" style="background: #f1f5f9; padding: 10px 14px; border-radius: 6px; font-size: 12px; color: var(--text-muted);">
          18% Statutory GST is calculated automatically on Base + Overtime subtotal.
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-invoice">Cancel</button>
        <button type="submit" class="btn btn-primary">Generate Invoice</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: WhatsApp Communications -->
<div class="modal-overlay" id="modal-whatsapp">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">📱 WhatsApp Client Dispatch</div>
      <button class="modal-close" data-close="modal-whatsapp">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Select Client Site</label>
        <select class="form-select" id="wa-site-select"></select>
      </div>
      <div class="form-group">
        <label class="form-label">Communication Template</label>
        <select class="form-select" id="wa-template-select">
          <option value="musterRoll">Daily Guard Duty Muster Roll</option>
          <option value="incidentAlert">Security Incident Alert</option>
          <option value="invoiceNotice">Monthly Staffing Billing Invoice</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Message Preview</label>
        <textarea class="form-input" id="wa-preview-text" rows="5" readonly style="background: var(--bg);"></textarea>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-close="modal-whatsapp">Close</button>
      <a href="#" target="_blank" class="btn btn-success" id="wa-send-btn">Open in WhatsApp</a>
    </div>
  </div>
</div>

<!-- Modal: Update Attendance -->
<div class="modal-overlay" id="modal-update-attendance">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">📋 Update Shift Post Attendance</div>
      <button class="modal-close" data-close="modal-update-attendance">&times;</button>
    </div>
    <form id="form-update-attendance">
      <input type="hidden" id="upd-dep-id">
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Attendance Status</label>
          <select class="form-select" id="upd-dep-status">
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Absent / No-Show">Absent / No-Show</option>
            <option value="Reliever Deployed">Reliever Deployed</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Supervisor Remarks</label>
          <input type="text" class="form-input" id="upd-dep-remarks" placeholder="Notes on turnout, relief, post coverage">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-update-attendance">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Update Incident -->
<div class="modal-overlay" id="modal-update-incident">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">🚨 Update Incident Status</div>
      <button class="modal-close" data-close="modal-update-incident">&times;</button>
    </div>
    <form id="form-update-incident">
      <input type="hidden" id="upd-inc-id">
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Investigation / Resolution Status</label>
          <select class="form-select" id="upd-inc-status">
            <option value="Reported">Reported</option>
            <option value="Investigated">Investigated</option>
            <option value="Action Resolved">Action Resolved</option>
            <option value="Escalated to Client">Escalated to Client</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Updated Action Taken / Resolution Summary</label>
          <textarea class="form-input" id="upd-inc-action" rows="3"></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-update-incident">Cancel</button>
        <button type="submit" class="btn btn-primary">Update Incident</button>
      </div>
    </form>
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
  guards: [],
  sites: [],
  deployments: [],
  incidents: [],
  invoices: [],
  kpis: {}
};

function formatINR(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

function localDate(d) {
  var dt = d || new Date();
  var y = dt.getFullYear();
  var m = String(dt.getMonth() + 1).padStart(2, '0');
  var day = String(dt.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function localMonth(d) {
  var dt = d || new Date();
  var y = dt.getFullYear();
  var m = String(dt.getMonth() + 1).padStart(2, '0');
  return y + '-' + m;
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
        .api(action, params || {});
    } else {
      reject(new Error('Google Apps Script environment not available'));
    }
  });
}

function openModal(id) {
  var m = document.getElementById(id);
  if (m) m.classList.add('active');
}

function closeModal(id) {
  var m = document.getElementById(id);
  if (m) m.classList.remove('active');
}

function showView(viewId) {
  var views = document.querySelectorAll('.tab-view');
  for (var i = 0; i < views.length; i++) {
    views[i].classList.remove('active');
  }
  var target = document.getElementById('view-' + viewId);
  if (target) target.classList.add('active');

  var navs = document.querySelectorAll('.nav-item');
  for (var j = 0; j < navs.length; j++) {
    if (navs[j].dataset.view === viewId) {
      navs[j].classList.add('active');
    } else {
      navs[j].classList.remove('active');
    }
  }

  var titles = {
    dashboard: { title: 'Operations Dashboard', sub: 'Real-time guard force deployment, site security muster rolls & compliance' },
    guards: { title: 'Guard Force Roster', sub: 'PSARA compliance, weapon authorization, uniform turnout & personnel directory' },
    sites: { title: 'Client Sites & Posts', sub: 'Facilities protected, required shift headcount & monthly retainer rates' },
    deployments: { title: 'Daily Shift Muster Roll', sub: 'Day & night guard post scheduling, reliever allocations & attendance' },
    incidents: { title: 'Security Incidents & Alerts', sub: 'Logbook of breaches, CCTV faults, trespassers & client notifications' },
    invoices: { title: 'Staffing Billing & GST', sub: 'Monthly guard shift billing statements with 18% statutory GST reconciliation' },
    settings: { title: 'Settings & Daily Digest', sub: 'Automated 8 AM executive briefing dispatch & demo dataset manager' }
  };
  var t = titles[viewId] || titles.dashboard;
  document.getElementById('page-title').textContent = t.title;
  document.getElementById('page-subtitle').textContent = t.sub;
}

// Load Dashboard
function loadDashboard() {
  callApi('dashboard.get', {}).then(function(res) {
    if (!res || !res.ok) return;
    var data = res.data;
    var k = data.kpis || {};
    document.getElementById('kpi-guards').textContent = k.activeGuardsCount || 0;
    document.getElementById('kpi-sites').textContent = k.activeSitesCount || 0;
    document.getElementById('kpi-deployments').textContent = k.totalDeploymentsCount || 0;
    document.getElementById('kpi-incidents').textContent = k.openIncidentsCount || 0;
    document.getElementById('kpi-revenue').textContent = formatINR(k.mtdRevenue || 0);
    document.getElementById('kpi-attendance').textContent = (k.attendanceRate || 100) + '%';

    // Deployments snippet
    var depTbody = document.getElementById('dashboard-deployments-tbody');
    var recDeps = data.recentDeployments || [];
    if (!recDeps.length) {
      depTbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No duty shifts recorded yet.</td></tr>';
    } else {
      depTbody.innerHTML = recDeps.map(function(d) {
        var statusBadge = d.attendanceStatus === 'Present' ? 'badge-success' :
                         (d.attendanceStatus === 'Reliever Deployed' ? 'badge-primary' : 'badge-danger');
        return '<tr>' +
          '<td>' + (d.deploymentDate || '') + '</td>' +
          '<td><strong>' + (d.siteId || '') + '</strong></td>' +
          '<td>' + (d.guardId || '') + '</td>' +
          '<td>' + (d.shiftType || '') + '</td>' +
          '<td>' + (d.postLocation || '') + '</td>' +
          '<td><span class="badge ' + statusBadge + '">' + (d.attendanceStatus || 'Present') + '</span></td>' +
        '</tr>';
      }).join('');
    }

    // Incidents snippet
    var incTbody = document.getElementById('dashboard-incidents-tbody');
    var openIncs = data.openIncidents || [];
    if (!openIncs.length) {
      incTbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No open security incidents. All sites secure.</td></tr>';
    } else {
      incTbody.innerHTML = openIncs.map(function(i) {
        var sevBadge = i.severity === 'Critical Emergency' ? 'badge-danger' :
                      (i.severity === 'High' ? 'badge-warning' : 'badge-neutral');
        return '<tr>' +
          '<td><strong>' + (i.id || '') + '</strong></td>' +
          '<td>' + (i.reportedDate || '') + '</td>' +
          '<td>' + (i.siteId || '') + '</td>' +
          '<td>' + (i.incidentType || '') + '</td>' +
          '<td><span class="badge ' + sevBadge + '">' + (i.severity || 'Medium') + '</span></td>' +
          '<td>' + (i.actionTaken || '') + '</td>' +
          '<td><span class="badge badge-warning">' + (i.status || 'Reported') + '</span></td>' +
        '</tr>';
      }).join('');
    }
  }).catch(function() {});
}

// Load Guards
function loadGuards() {
  var status = document.getElementById('filter-guard-status').value;
  var search = document.getElementById('search-guards').value;
  callApi('guards.list', { status: status, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.guards = res.data.guards || [];
    renderGuardsTable(APP_STATE.guards);
    populateGuardSelects(APP_STATE.guards);
  }).catch(function() {});
}

function renderGuardsTable(guards) {
  var tbody = document.getElementById('guards-tbody');
  if (!guards.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No guards found. Click "+ Enrol Guard" to register personnel.</td></tr>';
    return;
  }
  tbody.innerHTML = guards.map(function(g) {
    var statBadge = g.status === 'Active On-Duty' ? 'badge-success' : 'badge-neutral';
    var roleBadge = g.guardRole === 'Armed Security Guard' ? 'badge-danger' :
                   (g.guardRole === 'Head Guard' ? 'badge-primary' : 'badge-neutral');
    var btnText = g.status === 'Active On-Duty' ? 'Mark Leave' : 'Activate';
    return '<tr>' +
      '<td><strong>' + g.id + '</strong></td>' +
      '<td><div style="font-weight: 600;">' + g.fullName + '</div></td>' +
      '<td>' + g.phone + '</td>' +
      '<td><span class="badge ' + roleBadge + '">' + g.guardRole + '</span>' + (g.exServiceman === 'Yes' ? ' <span class="badge badge-warning">Ex-Service</span>' : '') + '</td>' +
      '<td><div style="font-size: 11px;"><strong>PSARA:</strong> ' + (g.psaraLicenseNumber || 'Pending') + '</div><div style="font-size: 11px; color: var(--text-dim);">UID: ' + (g.aadhaarNo || '-') + '</div></td>' +
      '<td>' + (g.uniformIssued || 'Full Kit Issued') + '</td>' +
      '<td>' + formatINR(g.dailyShiftRate || 650) + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + g.status + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-toggle-guard" data-id="' + g.id + '" data-status="' + g.status + '">' + btnText + '</button></td>' +
    '</tr>';
  }).join('');
}

// Load Sites
function loadSites() {
  var status = document.getElementById('filter-site-status').value;
  var search = document.getElementById('search-sites').value;
  callApi('sites.list', { status: status, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.sites = res.data.sites || [];
    renderSitesTable(APP_STATE.sites);
    populateSiteSelects(APP_STATE.sites);
  }).catch(function() {});
}

function renderSitesTable(sites) {
  var tbody = document.getElementById('sites-tbody');
  if (!sites.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No client sites registered. Click "+ Register Client Site".</td></tr>';
    return;
  }
  tbody.innerHTML = sites.map(function(s) {
    var statBadge = s.status === 'Active Retainer' ? 'badge-success' : 'badge-neutral';
    return '<tr>' +
      '<td><strong>' + s.id + '</strong></td>' +
      '<td><div style="font-weight: 600;">' + s.clientName + '</div><div style="font-size: 11px; color: var(--text-dim);">' + s.siteName + '</div></td>' +
      '<td>' + (s.siteAddress || '') + '</td>' +
      '<td><div>' + (s.contactPerson || '') + '</div><div style="font-size: 11px; color: var(--text-dim);">' + (s.contactPhone || '') + '</div></td>' +
      '<td><span class="badge badge-primary">' + (s.requiredGuardsDay || 2) + ' Day</span></td>' +
      '<td><span class="badge badge-neutral">' + (s.requiredGuardsNight || 2) + ' Night</span></td>' +
      '<td>' + (s.shiftDurationHours || 12) + 'h</td>' +
      '<td>' + formatINR(s.billingRatePerGuardMonth || 24000) + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + s.status + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-open-wa" data-site-id="' + s.id + '" title="Send WhatsApp">📱 WA</button></td>' +
    '</tr>';
  }).join('');
}

// Load Deployments
function loadDeployments() {
  var siteId = document.getElementById('filter-deployment-site').value;
  var attendance = document.getElementById('filter-deployment-status').value;
  callApi('deployments.list', { siteId: siteId, attendanceStatus: attendance }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.deployments = res.data.deployments || [];
    renderDeploymentsTable(APP_STATE.deployments);
  }).catch(function() {});
}

function renderDeploymentsTable(deployments) {
  var tbody = document.getElementById('deployments-tbody');
  if (!deployments.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No shift duty deployments recorded.</td></tr>';
    return;
  }
  tbody.innerHTML = deployments.map(function(d) {
    var statusBadge = d.attendanceStatus === 'Present' ? 'badge-success' :
                     (d.attendanceStatus === 'Reliever Deployed' ? 'badge-primary' : 'badge-danger');
    return '<tr>' +
      '<td><strong>' + d.id + '</strong></td>' +
      '<td>' + d.deploymentDate + '</td>' +
      '<td><strong>' + d.siteId + '</strong></td>' +
      '<td>' + d.guardId + '</td>' +
      '<td>' + d.shiftType + '</td>' +
      '<td>' + (d.postLocation || 'Main Gate') + '</td>' +
      '<td><span class="badge ' + statusBadge + '">' + d.attendanceStatus + '</span></td>' +
      '<td>' + (d.supervisorRemarks || '') + '</td>' +
      '<td><button class="btn btn-secondary btn-sm btn-open-attendance" data-id="' + d.id + '" data-status="' + d.attendanceStatus + '" data-remarks="' + encodeURIComponent(d.supervisorRemarks || '') + '">Update</button></td>' +
    '</tr>';
  }).join('');
}

// Load Incidents
function loadIncidents() {
  var siteId = document.getElementById('filter-incident-site').value;
  var severity = document.getElementById('filter-incident-severity').value;
  callApi('incidents.list', { siteId: siteId, severity: severity }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.incidents = res.data.incidents || [];
    renderIncidentsTable(APP_STATE.incidents);
  }).catch(function() {});
}

function renderIncidentsTable(incidents) {
  var tbody = document.getElementById('incidents-tbody');
  if (!incidents.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No security incidents logged. Perimeter secure.</td></tr>';
    return;
  }
  tbody.innerHTML = incidents.map(function(i) {
    var sevBadge = i.severity === 'Critical Emergency' ? 'badge-danger' :
                  (i.severity === 'High' ? 'badge-warning' : 'badge-neutral');
    var statBadge = i.status === 'Action Resolved' ? 'badge-success' : 'badge-warning';
    return '<tr>' +
      '<td><strong>' + i.id + '</strong></td>' +
      '<td>' + i.reportedDate + '</td>' +
      '<td>' + i.siteId + '</td>' +
      '<td>' + i.incidentType + '</td>' +
      '<td><span class="badge ' + sevBadge + '">' + i.severity + '</span></td>' +
      '<td>' + (i.incidentDetails || '') + '</td>' +
      '<td>' + (i.actionTaken || '') + '</td>' +
      '<td>' + (i.reportedByGuard || '') + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + i.status + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-open-incident" data-id="' + i.id + '" data-status="' + i.status + '" data-action="' + encodeURIComponent(i.actionTaken || '') + '">Update</button></td>' +
    '</tr>';
  }).join('');
}

// Load Invoices
function loadInvoices() {
  var siteId = document.getElementById('filter-invoice-site').value;
  var status = document.getElementById('filter-invoice-status').value;
  callApi('invoices.list', { siteId: siteId, paymentStatus: status }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.invoices = res.data.invoices || [];
    renderInvoicesTable(APP_STATE.invoices);
  }).catch(function() {});
}

function renderInvoicesTable(invoices) {
  var tbody = document.getElementById('invoices-tbody');
  if (!invoices.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No staffing invoices generated.</td></tr>';
    return;
  }
  tbody.innerHTML = invoices.map(function(inv) {
    var statBadge = inv.paymentStatus === 'Paid in Full' ? 'badge-success' :
                   (inv.paymentStatus === 'Overdue' ? 'badge-danger' : 'badge-warning');
    return '<tr>' +
      '<td><strong>' + inv.id + '</strong></td>' +
      '<td>' + inv.siteId + '</td>' +
      '<td>' + inv.billingMonth + '</td>' +
      '<td>' + (inv.totalShiftsBilled || 0) + '</td>' +
      '<td>' + formatINR(inv.baseStaffingAmount || 0) + '</td>' +
      '<td>' + formatINR(inv.overtimeAmount || 0) + '</td>' +
      '<td>' + formatINR(inv.gstAmount || 0) + '</td>' +
      '<td><strong>' + formatINR(inv.grossInvoiceAmount || 0) + '</strong></td>' +
      '<td><span class="badge ' + statBadge + '">' + inv.paymentStatus + '</span></td>' +
      '<td>' +
        (inv.paymentStatus !== 'Paid in Full' ?
          '<button class="btn btn-secondary btn-sm btn-pay-invoice" data-id="' + inv.id + '">Mark Paid</button>' :
          '<span style="font-size: 11px; color: var(--success);">Paid ' + (inv.paymentDate || '') + '</span>') +
      '</td>' +
    '</tr>';
  }).join('');
}

// Select Populators
function populateSiteSelects(sites) {
  var selects = ['filter-deployment-site', 'filter-incident-site', 'filter-invoice-site', 'd-site-select', 'inc-site-select', 'inv-site-select', 'wa-site-select'];
  selects.forEach(function(selId) {
    var sel = document.getElementById(selId);
    if (!sel) return;
    var isFilter = selId.startsWith('filter-');
    var curVal = sel.value;
    var opts = isFilter ? '<option value="">All Protected Sites</option>' : '<option value="">-- Choose Client Facility --</option>';
    sites.forEach(function(s) {
      opts += '<option value="' + s.id + '">' + s.clientName + ' (' + s.siteName + ')</option>';
    });
    sel.innerHTML = opts;
    if (curVal) sel.value = curVal;
  });
}

function populateGuardSelects(guards) {
  var sel = document.getElementById('d-guard-select');
  if (!sel) return;
  var curVal = sel.value;
  var opts = '<option value="">-- Choose Guard Personnel --</option>';
  guards.forEach(function(g) {
    opts += '<option value="' + g.id + '">' + g.fullName + ' (' + g.guardRole + ')</option>';
  });
  sel.innerHTML = opts;
  if (curVal) sel.value = curVal;
}

// WhatsApp Handlers
var currentWATemplates = null;
function openWhatsAppForSite(siteId) {
  document.getElementById('wa-site-select').value = siteId;
  loadWhatsAppTemplates(siteId);
  openModal('modal-whatsapp');
}

function loadWhatsAppTemplates(siteId) {
  if (!siteId) return;
  callApi('whatsapp.getTemplates', { siteId: siteId }).then(function(res) {
    if (res && res.ok) {
      currentWATemplates = res.data.templates;
      updateWhatsAppPreview();
    }
  }).catch(function() {});
}

function updateWhatsAppPreview() {
  if (!currentWATemplates) return;
  var tmplKey = document.getElementById('wa-template-select').value;
  var tmpl = currentWATemplates[tmplKey];
  if (tmpl) {
    document.getElementById('wa-preview-text').value = tmpl.text;
    document.getElementById('wa-send-btn').href = tmpl.url;
  }
}

// Bootstrapping & Event Listeners
document.addEventListener('DOMContentLoaded', function() {
  // Navigation
  var navLinks = document.querySelectorAll('.nav-item');
  for (var i = 0; i < navLinks.length; i++) {
    navLinks[i].onclick = function(e) {
      e.preventDefault();
      var view = this.dataset.view;
      showView(view);
    };
  }

  // Dashboard shortcut buttons
  var btnDashShifts = document.getElementById('btn-dash-view-shifts');
  if (btnDashShifts) btnDashShifts.onclick = function() { showView('deployments'); };
  var btnDashIncs = document.getElementById('btn-dash-view-incidents');
  if (btnDashIncs) btnDashIncs.onclick = function() { showView('incidents'); };

  // Quick Action Buttons in Header
  document.getElementById('btn-quick-wa').onclick = function() {
    var sites = APP_STATE.sites || [];
    if (sites.length) {
      openWhatsAppForSite(sites[0].id);
    } else {
      openModal('modal-whatsapp');
    }
  };
  document.getElementById('btn-quick-guard').onclick = function() { openModal('modal-guard'); };
  document.getElementById('btn-quick-deploy').onclick = function() {
    document.getElementById('d-date').value = localDate();
    openModal('modal-deployment');
  };
  document.getElementById('btn-quick-incident').onclick = function() {
    document.getElementById('inc-date').value = localDate();
    openModal('modal-incident');
  };

  // Section Action Buttons
  document.getElementById('btn-add-guard').onclick = function() { openModal('modal-guard'); };
  document.getElementById('btn-add-site').onclick = function() { openModal('modal-site'); };
  document.getElementById('btn-add-deployment').onclick = function() {
    document.getElementById('d-date').value = localDate();
    openModal('modal-deployment');
  };
  document.getElementById('btn-add-incident').onclick = function() {
    document.getElementById('inc-date').value = localDate();
    openModal('modal-incident');
  };
  document.getElementById('btn-add-invoice').onclick = function() {
    document.getElementById('inv-month').value = localMonth();
    openModal('modal-invoice');
  };

  // Modal close buttons (data-close)
  var closeBtns = document.querySelectorAll('[data-close]');
  for (var c = 0; c < closeBtns.length; c++) {
    closeBtns[c].onclick = function() {
      closeModal(this.dataset.close);
    };
  }

  // Event delegation on table bodies
  document.getElementById('guards-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-toggle-guard');
    if (!btn) return;
    var id = btn.dataset.id;
    var cur = btn.dataset.status;
    var next = cur === 'Active On-Duty' ? 'On Leave' : 'Active On-Duty';
    callApi('guards.updateStatus', { id: id, status: next }).then(function(res) {
      if (res && res.ok) {
        showToast('Guard status updated to ' + next);
        loadGuards();
        loadDashboard();
      }
    });
  };

  document.getElementById('sites-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-open-wa');
    if (!btn) return;
    openWhatsAppForSite(btn.dataset.siteId);
  };

  document.getElementById('deployments-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-open-attendance');
    if (!btn) return;
    document.getElementById('upd-dep-id').value = btn.dataset.id;
    document.getElementById('upd-dep-status').value = btn.dataset.status;
    document.getElementById('upd-dep-remarks').value = decodeURIComponent(btn.dataset.remarks || '');
    openModal('modal-update-attendance');
  };

  document.getElementById('incidents-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-open-incident');
    if (!btn) return;
    document.getElementById('upd-inc-id').value = btn.dataset.id;
    document.getElementById('upd-inc-status').value = btn.dataset.status;
    document.getElementById('upd-inc-action').value = decodeURIComponent(btn.dataset.action || '');
    openModal('modal-update-incident');
  };

  document.getElementById('invoices-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-pay-invoice');
    if (!btn) return;
    var id = btn.dataset.id;
    callApi('invoices.updateStatus', { id: id, paymentStatus: 'Paid in Full' }).then(function(res) {
      if (res && res.ok) {
        showToast('Invoice ' + id + ' marked as Paid in Full.');
        loadInvoices();
        loadDashboard();
      }
    });
  };

  // Forms
  document.getElementById('form-guard').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      fullName: document.getElementById('g-name').value,
      phone: document.getElementById('g-phone').value,
      aadhaarNo: document.getElementById('g-aadhaar').value,
      psaraLicenseNumber: document.getElementById('g-psara').value,
      guardRole: document.getElementById('g-role').value,
      exServiceman: document.getElementById('g-exservice').value,
      uniformIssued: document.getElementById('g-uniform').value,
      dailyShiftRate: document.getElementById('g-rate').value
    };
    callApi('guards.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Guard enrolled: ' + res.data.guard.id);
        closeModal('modal-guard');
        document.getElementById('form-guard').reset();
        loadGuards();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-site').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      clientName: document.getElementById('s-client').value,
      siteName: document.getElementById('s-site').value,
      siteAddress: document.getElementById('s-address').value,
      contactPerson: document.getElementById('s-contact').value,
      contactPhone: document.getElementById('s-phone').value,
      requiredGuardsDay: document.getElementById('s-dayguards').value,
      requiredGuardsNight: document.getElementById('s-nightguards').value,
      shiftDurationHours: document.getElementById('s-hours').value,
      billingRatePerGuardMonth: document.getElementById('s-rate').value
    };
    callApi('sites.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Site registered: ' + res.data.site.id);
        closeModal('modal-site');
        document.getElementById('form-site').reset();
        loadSites();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-deployment').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      deploymentDate: document.getElementById('d-date').value,
      siteId: document.getElementById('d-site-select').value,
      guardId: document.getElementById('d-guard-select').value,
      shiftType: document.getElementById('d-shift').value,
      postLocation: document.getElementById('d-location').value,
      attendanceStatus: document.getElementById('d-attendance').value,
      supervisorRemarks: document.getElementById('d-remarks').value
    };
    callApi('deployments.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Duty shift assigned: ' + res.data.deployment.id);
        closeModal('modal-deployment');
        document.getElementById('form-deployment').reset();
        loadDeployments();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-incident').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      siteId: document.getElementById('inc-site-select').value,
      reportedDate: document.getElementById('inc-date').value,
      incidentType: document.getElementById('inc-type').value,
      severity: document.getElementById('inc-severity').value,
      incidentDetails: document.getElementById('inc-details').value,
      actionTaken: document.getElementById('inc-action').value,
      reportedByGuard: document.getElementById('inc-guard').value
    };
    callApi('incidents.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Security incident recorded: ' + res.data.incident.id);
        closeModal('modal-incident');
        document.getElementById('form-incident').reset();
        loadIncidents();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-invoice').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      siteId: document.getElementById('inv-site-select').value,
      billingMonth: document.getElementById('inv-month').value,
      totalShiftsBilled: document.getElementById('inv-shifts').value,
      baseStaffingAmount: document.getElementById('inv-base').value,
      overtimeAmount: document.getElementById('inv-overtime').value
    };
    callApi('invoices.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Staffing invoice created: ' + res.data.invoice.id);
        closeModal('modal-invoice');
        document.getElementById('form-invoice').reset();
        loadInvoices();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-update-attendance').onsubmit = function(e) {
    e.preventDefault();
    var id = document.getElementById('upd-dep-id').value;
    var status = document.getElementById('upd-dep-status').value;
    var remarks = document.getElementById('upd-dep-remarks').value;
    callApi('deployments.updateAttendance', { id: id, attendanceStatus: status, supervisorRemarks: remarks }).then(function(res) {
      if (res && res.ok) {
        showToast('Attendance updated.');
        closeModal('modal-update-attendance');
        loadDeployments();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-update-incident').onsubmit = function(e) {
    e.preventDefault();
    var id = document.getElementById('upd-inc-id').value;
    var status = document.getElementById('upd-inc-status').value;
    var action = document.getElementById('upd-inc-action').value;
    callApi('incidents.updateStatus', { id: id, status: status, actionTaken: action }).then(function(res) {
      if (res && res.ok) {
        showToast('Incident updated.');
        closeModal('modal-update-incident');
        loadIncidents();
        loadDashboard();
      }
    });
  };

  // Settings: Seed Sample Data
  document.getElementById('btn-settings-seed').onclick = function() {
    if (!confirm('Seed realistic sample guard force records, client facilities, duty shifts, and incidents?')) return;
    callApi('admin.seed', {}).then(function(res) {
      if (res && res.ok) {
        showToast('Sample staffing records seeded successfully.');
        loadDashboard();
        loadGuards();
        loadSites();
        loadDeployments();
        loadIncidents();
        loadInvoices();
      }
    });
  };

  // WhatsApp listeners
  document.getElementById('wa-site-select').onchange = function() {
    loadWhatsAppTemplates(this.value);
  };
  document.getElementById('wa-template-select').onchange = updateWhatsAppPreview;

  // Theme toggle
  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.onclick = function() {
      var current = document.documentElement.getAttribute('data-theme');
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
    };
  }

  // Filters
  document.getElementById('filter-guard-status').onchange = loadGuards;
  document.getElementById('search-guards').oninput = loadGuards;
  document.getElementById('filter-site-status').onchange = loadSites;
  document.getElementById('search-sites').oninput = loadSites;
  document.getElementById('filter-deployment-site').onchange = loadDeployments;
  document.getElementById('filter-deployment-status').onchange = loadDeployments;
  document.getElementById('filter-incident-site').onchange = loadIncidents;
  document.getElementById('filter-incident-severity').onchange = loadIncidents;
  document.getElementById('filter-invoice-site').onchange = loadInvoices;
  document.getElementById('filter-invoice-status').onchange = loadInvoices;

  // Boot data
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

  // Initial load
  loadDashboard();
  loadGuards();
  loadSites();
  loadDeployments();
  loadIncidents();
  loadInvoices();
});
</script>
</body>
</html>`;

const targetFile = path.join(APP_ROOT, 'src/Index.html');
fs.writeFileSync(targetFile, htmlContent, 'utf8');
console.log(`Successfully generated ${targetFile} (${Math.round(htmlContent.length / 1024)} KB)`);
