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
<title>AKcelerateHQ Coworking Space &amp; Flexible Desk Booking Manager</title>
<style>
/* Reset & Base */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --primary: #0d9488;
  --primary-hover: #0f766e;
  --primary-glow: rgba(13, 148, 136, 0.25);
  --accent: #0f172a;
  --accent-hover: #1e293b;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --border: #e2e8f0;
  --border-focus: #0d9488;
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
  --bg: #09131d;
  --surface: #10202e;
  --surface-raised: #162b3d;
  --border: #1e3a4e;
  --border-focus: #14b8a6;
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --primary-glow: rgba(20, 184, 166, 0.2);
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
  background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 20px;
  box-shadow: 0 2px 6px rgba(13, 148, 136, 0.35);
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
.kpi-card.teal::before { background-color: var(--primary); }
.kpi-card.success::before { background-color: var(--success); }
.kpi-card.warning::before { background-color: var(--warning); }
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
  background-color: rgba(13, 148, 136, 0.03);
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
.badge-primary { background: #ccfbf1; color: #0f766e; }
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
  border-left: 4px solid var(--primary);
}
</style>
</head>
<body>

<aside class="app-sidebar">
  <div class="sidebar-header">
    <div class="brand-icon">🏢</div>
    <div>
      <div class="brand-text">AKcelerateHQ</div>
      <div class="brand-sub">Coworking &amp; Flex Desk Desk</div>
    </div>
  </div>

  <nav class="sidebar-nav">
    <a class="nav-item active" data-view="dashboard">
      <span class="icon">📊</span>
      <span>Operations Cockpit</span>
    </a>
    <a class="nav-item" data-view="desks">
      <span class="icon">🪑</span>
      <span>Desks &amp; Cabins</span>
    </a>
    <a class="nav-item" data-view="members">
      <span class="icon">👥</span>
      <span>Member Companies</span>
    </a>
    <a class="nav-item" data-view="bookings">
      <span class="icon">🎫</span>
      <span>Bookings &amp; Day Passes</span>
    </a>
    <a class="nav-item" data-view="meetings">
      <span class="icon">📅</span>
      <span>Meeting Room Slots</span>
    </a>
    <a class="nav-item" data-view="invoices">
      <span class="icon">💰</span>
      <span>Member Billing &amp; GST</span>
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
      <h1 id="page-title">Operations Cockpit</h1>
      <p id="page-subtitle">Real-time desk occupancy, member bookings, meeting room reservations &amp; billing</p>
    </div>
    <div class="header-actions">
      <button class="btn btn-secondary btn-sm" id="btn-quick-wa">📱 WhatsApp Notice</button>
      <button class="btn btn-primary btn-sm" id="btn-quick-booking">+ Day Pass / Desk</button>
      <button class="btn btn-warning btn-sm" id="btn-quick-meeting">📅 Book Room</button>
      <button class="btn btn-secondary btn-sm" id="btn-quick-member">+ Add Member</button>
    </div>
  </header>

  <div class="content-container">

    <!-- VIEW: Dashboard -->
    <section class="tab-view active" id="view-dashboard">
      <div class="kpi-grid">
        <div class="kpi-card teal">
          <div class="kpi-label">Total Workstations</div>
          <div class="kpi-value" id="kpi-total-desks">0</div>
          <div class="kpi-sub">Hot Desks, Cabins &amp; Suites</div>
        </div>
        <div class="kpi-card success">
          <div class="kpi-label">Occupied Desks</div>
          <div class="kpi-value" id="kpi-occupied-desks">0</div>
          <div class="kpi-sub">Active Leases &amp; Passes</div>
        </div>
        <div class="kpi-card info">
          <div class="kpi-label">Occupancy Rate</div>
          <div class="kpi-value" id="kpi-occupancy-rate">0%</div>
          <div class="kpi-sub">Floor Space Utilization</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Retained Members</div>
          <div class="kpi-value" id="kpi-members">0</div>
          <div class="kpi-sub">Startups &amp; Enterprise Teams</div>
        </div>
        <div class="kpi-card warning">
          <div class="kpi-label">Today's Meeting Sessions</div>
          <div class="kpi-value" id="kpi-meetings">0</div>
          <div class="kpi-sub">Conference &amp; Boardrooms</div>
        </div>
        <div class="kpi-card success">
          <div class="kpi-label">Staffing &amp; Rent MTD</div>
          <div class="kpi-value" id="kpi-revenue">₹0</div>
          <div class="kpi-sub">Includes 18% Statutory GST</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>🎫</span> Recent Desk Bookings &amp; Day Passes</div>
          <button class="btn btn-secondary btn-sm" id="btn-dash-view-bookings">View All Bookings &rarr;</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Booking ID</th>
                <th>Member / Visitor</th>
                <th>Desk / Cabin</th>
                <th>Pass Type</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="dashboard-bookings-tbody">
              <tr><td colspan="7" style="text-align: center; color: var(--text-muted);">Loading bookings...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>📅</span> Today's Meeting Room Reservations</div>
          <button class="btn btn-secondary btn-sm" id="btn-dash-view-meetings">View All Meetings &rarr;</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Room</th>
                <th>Member Company</th>
                <th>Meeting Title</th>
                <th>Time Slot</th>
                <th>Charged</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="dashboard-meetings-tbody">
              <tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No meeting room reservations scheduled today.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Desks & Cabins Inventory -->
    <section class="tab-view" id="view-desks">
      <div class="toolbar">
        <div class="toolbar-group">
          <input type="text" class="form-input" id="search-desks" placeholder="Search desk number, zone, amenities..." style="width: 280px;">
          <select class="form-select" id="filter-desk-type">
            <option value="">All Inventory Types</option>
            <option value="Hot Desk">Hot Desk</option>
            <option value="Dedicated Desk">Dedicated Desk</option>
            <option value="Private Cabin">Private Cabin</option>
            <option value="Meeting Room">Meeting Room</option>
          </select>
          <select class="form-select" id="filter-desk-status">
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Occupied / Reserved">Occupied / Reserved</option>
            <option value="Under Maintenance">Under Maintenance</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-desk">+ Add Workstation / Room</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="desks-table">
            <thead>
              <tr>
                <th>Desk ID</th>
                <th>Workstation / Room Name</th>
                <th>Type</th>
                <th>Floor Zone</th>
                <th>Daily Rate</th>
                <th>Monthly Rate</th>
                <th>Hourly Room Rate</th>
                <th>Amenities</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="desks-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading desk inventory...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Member Companies -->
    <section class="tab-view" id="view-members">
      <div class="toolbar">
        <div class="toolbar-group">
          <input type="text" class="form-input" id="search-members" placeholder="Search company, contact, GSTIN..." style="width: 280px;">
          <select class="form-select" id="filter-member-plan">
            <option value="">All Member Plans</option>
            <option value="Monthly Hot Desk">Monthly Hot Desk</option>
            <option value="Dedicated Team Desk">Dedicated Team Desk</option>
            <option value="Private Cabin Lease">Private Cabin Lease</option>
            <option value="Virtual Office">Virtual Office</option>
          </select>
          <select class="form-select" id="filter-member-status">
            <option value="">All Member Statuses</option>
            <option value="Active Member">Active Member</option>
            <option value="Under Notice">Under Notice</option>
            <option value="Alumni / Terminated">Alumni / Terminated</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-member">+ Register Member Company</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="members-table">
            <thead>
              <tr>
                <th>Member ID</th>
                <th>Company &amp; Brand</th>
                <th>Primary Contact &amp; Phone</th>
                <th>Email &amp; GSTIN</th>
                <th>Plan Type</th>
                <th>Active Desks</th>
                <th>Deposit</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="members-tbody">
              <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading member companies...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Bookings & Day Passes -->
    <section class="tab-view" id="view-bookings">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-booking-member">
            <option value="">All Member Companies</option>
          </select>
          <select class="form-select" id="filter-booking-status">
            <option value="">All Booking Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Checked In">Checked In</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary" id="btn-add-booking">+ Book Desk / Day Pass</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="bookings-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Date</th>
                <th>Member / Visitor</th>
                <th>Desk / Cabin</th>
                <th>Pass Type</th>
                <th>Timing Window</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="bookings-tbody">
              <tr><td colspan="9" style="text-align: center; color: var(--text-muted);">Loading bookings &amp; day passes...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Meeting Room Slots -->
    <section class="tab-view" id="view-meetings">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-meeting-room">
            <option value="">All Meeting Rooms &amp; Boardrooms</option>
          </select>
          <input type="date" class="form-input" id="filter-meeting-date">
        </div>
        <div class="toolbar-group">
          <button class="btn btn-warning" id="btn-add-meeting">📅 Reserve Meeting Room</button>
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table id="meetings-table">
            <thead>
              <tr>
                <th>Reservation ID</th>
                <th>Date</th>
                <th>Room / Boardroom</th>
                <th>Member Company</th>
                <th>Meeting Title</th>
                <th>Time Slot</th>
                <th>Duration</th>
                <th>Amount Charged</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="meetings-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading meeting room reservations...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Member Billing & GST -->
    <section class="tab-view" id="view-invoices">
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="form-select" id="filter-invoice-member">
            <option value="">All Member Companies</option>
          </select>
          <select class="form-select" id="filter-invoice-status">
            <option value="">All Billing Statuses</option>
            <option value="Generated">Generated</option>
            <option value="Dispatched">Dispatched</option>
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
                <th>Member Company</th>
                <th>Billing Month</th>
                <th>Desk Rent</th>
                <th>Meeting Overages</th>
                <th>Cafeteria &amp; Print</th>
                <th>GST (18%)</th>
                <th>Gross Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="invoices-tbody">
              <tr><td colspan="10" style="text-align: center; color: var(--text-muted);">Loading member invoices...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- VIEW: Settings & Daily Digest -->
    <section class="tab-view" id="view-settings">
      <div class="card">
        <div class="card-header">
          <div class="card-title"><span>⚙️</span> Coworking Desk Operations &amp; Administration</div>
        </div>
        <div class="card-body">
          <div style="display: flex; flex-direction: column; gap: 20px;">
            <div>
              <h3 style="font-size: 14px; font-weight: 700; margin-bottom: 6px;">Daily Coworking Operations Briefing Digest</h3>
              <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 12px;">
                Automated 08:00 AM executive email digest summarizing active workspace occupancy %, conference room schedules, and outstanding member receivables.
              </p>
              <div class="badge badge-success">Trigger: Active (08:00 AM IST Daily)</div>
            </div>

            <hr style="border: none; border-top: 1px solid var(--border);">

            <div>
              <h3 style="font-size: 14px; font-weight: 700; margin-bottom: 6px;">Seed Sample Demonstration Data</h3>
              <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 12px;">
                Populate realistic hot desks, dedicated team cabins, boardrooms, member startups, meeting reservations, and monthly GST invoices.
              </p>
              <button class="btn btn-secondary" id="btn-settings-seed">🔄 Seed Realistic Coworking Records</button>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div>
</main>

<!-- MODALS -->

<!-- Modal: Add Workstation / Room -->
<div class="modal-overlay" id="modal-desk">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">🪑 Add Workstation / Meeting Room</div>
      <button class="modal-close" data-close="modal-desk">&times;</button>
    </div>
    <form id="form-desk">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Desk / Room Identifier *</label>
            <input type="text" class="form-input" id="d-number" required placeholder="e.g. Dedicated Desk D-15 or Boardroom B-2">
          </div>
          <div class="form-group">
            <label class="form-label">Workstation Type *</label>
            <select class="form-select" id="d-type" required>
              <option value="Hot Desk">Hot Desk</option>
              <option value="Dedicated Desk">Dedicated Desk</option>
              <option value="Private Cabin">Private Cabin</option>
              <option value="Meeting Room">Meeting Room</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Floor &amp; Zone Location</label>
          <input type="text" class="form-input" id="d-floor" value="Ground Floor Open Bay">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Daily Pass Rate (₹)</label>
            <input type="number" class="form-input" id="d-daily" value="500" min="0">
          </div>
          <div class="form-group">
            <label class="form-label">Monthly Retainer Rate (₹)</label>
            <input type="number" class="form-input" id="d-monthly" value="8500" min="0">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Hourly Meeting Rate (₹)</label>
            <input type="number" class="form-input" id="d-hourly" value="600" min="0">
          </div>
          <div class="form-group">
            <label class="form-label">Included Amenities</label>
            <input type="text" class="form-input" id="d-amenities" value="Ergonomic Chair, High-speed LAN, Power Outlets">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-desk">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Workstation</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Register Member Company -->
<div class="modal-overlay" id="modal-member">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">👥 Register Member Company</div>
      <button class="modal-close" data-close="modal-member">&times;</button>
    </div>
    <form id="form-member">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Company Legal Name *</label>
            <input type="text" class="form-input" id="m-company" required placeholder="e.g. ZeptoLogix AI Solutions Pvt Ltd">
          </div>
          <div class="form-group">
            <label class="form-label">Brand / Display Name</label>
            <input type="text" class="form-input" id="m-brand" placeholder="e.g. ZeptoLogix AI">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Primary Contact Person *</label>
            <input type="text" class="form-input" id="m-contact" required placeholder="e.g. Rohan Deshmukh">
          </div>
          <div class="form-group">
            <label class="form-label">Contact Phone *</label>
            <input type="text" class="form-input" id="m-phone" required placeholder="e.g. 9820011222">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Contact Email</label>
            <input type="email" class="form-input" id="m-email" placeholder="e.g. rohan@zeptologix.ai">
          </div>
          <div class="form-group">
            <label class="form-label">GSTIN (Optional)</label>
            <input type="text" class="form-input" id="m-gstin" placeholder="e.g. 27AABCZ1234F1Z8">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Membership Plan</label>
            <select class="form-select" id="m-plan">
              <option value="Dedicated Team Desk">Dedicated Team Desk</option>
              <option value="Monthly Hot Desk">Monthly Hot Desk</option>
              <option value="Private Cabin Lease">Private Cabin Lease</option>
              <option value="Virtual Office">Virtual Office</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Active Desks Count</label>
            <input type="number" class="form-input" id="m-desks" value="1" min="1">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Security Deposit Amount (₹)</label>
          <input type="number" class="form-input" id="m-deposit" value="15000" min="0">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-member">Cancel</button>
        <button type="submit" class="btn btn-primary">Register Member</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Book Desk / Day Pass -->
<div class="modal-overlay" id="modal-booking">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">🎫 Book Workstation / Day Pass</div>
      <button class="modal-close" data-close="modal-booking">&times;</button>
    </div>
    <form id="form-booking">
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Member Company *</label>
          <select class="form-select" id="b-member-select" required></select>
        </div>
        <div class="form-group">
          <label class="form-label">Workstation / Cabin *</label>
          <select class="form-select" id="b-desk-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Booking Date</label>
            <input type="date" class="form-input" id="b-date" required>
          </div>
          <div class="form-group">
            <label class="form-label">Pass Type</label>
            <select class="form-select" id="b-type">
              <option value="Day Pass">Day Pass</option>
              <option value="Monthly Lease">Monthly Lease</option>
              <option value="Flex Desk">Flex Desk</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Start Time</label>
            <input type="time" class="form-input" id="b-start" value="09:00">
          </div>
          <div class="form-group">
            <label class="form-label">End Time</label>
            <input type="time" class="form-input" id="b-end" value="18:00">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Visitor / User Name</label>
            <input type="text" class="form-input" id="b-visitor" placeholder="e.g. Visiting Engineer">
          </div>
          <div class="form-group">
            <label class="form-label">Payment Status</label>
            <select class="form-select" id="b-payment">
              <option value="Paid via UPI">Paid via UPI</option>
              <option value="Billed to Monthly Ledger">Billed to Monthly Ledger</option>
              <option value="Pending Payment">Pending Payment</option>
            </select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-booking">Cancel</button>
        <button type="submit" class="btn btn-primary">Confirm Booking</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Reserve Meeting Room -->
<div class="modal-overlay" id="modal-meeting">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">📅 Reserve Meeting Room / Boardroom</div>
      <button class="modal-close" data-close="modal-meeting">&times;</button>
    </div>
    <form id="form-meeting">
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Meeting Room / Boardroom *</label>
          <select class="form-select" id="mtg-room-select" required></select>
        </div>
        <div class="form-group">
          <label class="form-label">Booking Member Company *</label>
          <select class="form-select" id="mtg-member-select" required></select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Reservation Date *</label>
            <input type="date" class="form-input" id="mtg-date" required>
          </div>
          <div class="form-group">
            <label class="form-label">Time Slot *</label>
            <select class="form-select" id="mtg-timeslot" required>
              <option value="09:00 - 10:00">09:00 - 10:00</option>
              <option value="10:00 - 11:00">10:00 - 11:00</option>
              <option value="11:00 - 12:00">11:00 - 12:00</option>
              <option value="12:00 - 13:00">12:00 - 13:00</option>
              <option value="14:00 - 15:00">14:00 - 15:00</option>
              <option value="15:00 - 16:00">15:00 - 16:00</option>
              <option value="16:00 - 17:00">16:00 - 17:00</option>
              <option value="17:00 - 18:00">17:00 - 18:00</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Meeting Title / Agenda *</label>
            <input type="text" class="form-input" id="mtg-title" required placeholder="e.g. Product Architecture Review">
          </div>
          <div class="form-group">
            <label class="form-label">Duration (Hours)</label>
            <input type="number" class="form-input" id="mtg-duration" value="1" min="1" step="0.5">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close="modal-meeting">Cancel</button>
        <button type="submit" class="btn btn-warning">Reserve Slot</button>
      </div>
    </form>
  </div>
</div>

<!-- Modal: Generate Member Invoice -->
<div class="modal-overlay" id="modal-invoice">
  <div class="modal-dialog">
    <div class="modal-header">
      <div class="modal-title">💰 Generate Monthly Member Invoice</div>
      <button class="modal-close" data-close="modal-invoice">&times;</button>
    </div>
    <form id="form-invoice">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Member Company *</label>
            <select class="form-select" id="inv-member-select" required></select>
          </div>
          <div class="form-group">
            <label class="form-label">Billing Month *</label>
            <input type="month" class="form-input" id="inv-month" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Desk / Cabin Rent (₹)</label>
            <input type="number" class="form-input" id="inv-deskrent" value="18000" min="0">
          </div>
          <div class="form-group">
            <label class="form-label">Meeting Room Overages (₹)</label>
            <input type="number" class="form-input" id="inv-meetingaddon" value="0" min="0">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Printing &amp; Cafeteria Usage (₹)</label>
          <input type="number" class="form-input" id="inv-cafeprinting" value="0" min="0">
        </div>
        <div class="notice" style="background: #f1f5f9; padding: 10px 14px; border-radius: 6px; font-size: 12px; color: var(--text-muted);">
          18% Statutory GST is calculated automatically on the subtotal.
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
      <div class="modal-title">📱 WhatsApp Member Dispatch</div>
      <button class="modal-close" data-close="modal-whatsapp">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label class="form-label">Select Member Company</label>
        <select class="form-select" id="wa-member-select"></select>
      </div>
      <div class="form-group">
        <label class="form-label">Communication Template</label>
        <select class="form-select" id="wa-template-select">
          <option value="meetingConfirm">Meeting Room Confirmation &amp; WiFi</option>
          <option value="invoiceDemand">Monthly Workspace Membership Invoice</option>
          <option value="dayPassWelcome">Coworking Day Pass Welcome Notice</option>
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
  desks: [],
  members: [],
  bookings: [],
  meetings: [],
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
    dashboard: { title: 'Operations Cockpit', sub: 'Real-time desk occupancy, member bookings, meeting room reservations & billing' },
    desks: { title: 'Desks & Cabins Inventory', sub: 'Hot desks, dedicated team tables, soundproof cabins & boardrooms' },
    members: { title: 'Member Companies', sub: 'Retained startups, enterprise tenants, KYC details & active desk counts' },
    bookings: { title: 'Bookings & Day Passes', sub: 'Workstation check-ins, visitor day passes & casual flex bookings' },
    meetings: { title: 'Meeting Room Slots', sub: 'Live conference room scheduler with conflict prevention & hour limits' },
    invoices: { title: 'Member Billing & GST', sub: 'Monthly workspace rent roll statements with 18% statutory GST reconciliation' },
    settings: { title: 'Settings & Daily Digest', sub: 'Automated 8 AM space utilization briefing dispatch & demo dataset manager' }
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
    document.getElementById('kpi-total-desks').textContent = k.totalDesksCount || 0;
    document.getElementById('kpi-occupied-desks').textContent = k.occupiedDesksCount || 0;
    document.getElementById('kpi-occupancy-rate').textContent = (k.occupancyRate || 0) + '%';
    document.getElementById('kpi-members').textContent = k.activeMembersCount || 0;
    document.getElementById('kpi-meetings').textContent = k.todayMeetingsCount || 0;
    document.getElementById('kpi-revenue').textContent = formatINR(k.mtdBilledRevenue || 0);

    // Bookings snippet
    var bkgTbody = document.getElementById('dashboard-bookings-tbody');
    var recBkgs = data.recentBookings || [];
    if (!recBkgs.length) {
      bkgTbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No workstation bookings recorded yet.</td></tr>';
    } else {
      bkgTbody.innerHTML = recBkgs.map(function(b) {
        var statusBadge = b.bookingStatus === 'Checked In' ? 'badge-success' :
                         (b.bookingStatus === 'Confirmed' ? 'badge-primary' : 'badge-neutral');
        return '<tr>' +
          '<td>' + (b.bookingDate || '') + '</td>' +
          '<td><strong>' + (b.id || '') + '</strong></td>' +
          '<td>' + (b.visitorName || b.memberId || '') + '</td>' +
          '<td>' + (b.deskId || '') + '</td>' +
          '<td>' + (b.bookingType || '') + '</td>' +
          '<td>' + (b.paymentStatus || '') + '</td>' +
          '<td><span class="badge ' + statusBadge + '">' + (b.bookingStatus || 'Confirmed') + '</span></td>' +
        '</tr>';
      }).join('');
    }

    // Meetings snippet
    var mtgTbody = document.getElementById('dashboard-meetings-tbody');
    var todayMtgs = data.todayMeetings || [];
    if (!todayMtgs.length) {
      mtgTbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No meeting room reservations scheduled today.</td></tr>';
    } else {
      mtgTbody.innerHTML = todayMtgs.map(function(m) {
        return '<tr>' +
          '<td>' + (m.reservationDate || '') + '</td>' +
          '<td><strong>' + (m.deskId || '') + '</strong></td>' +
          '<td>' + (m.memberId || '') + '</td>' +
          '<td>' + (m.meetingTitle || '') + '</td>' +
          '<td><span class="badge badge-warning">' + (m.timeSlot || '') + '</span></td>' +
          '<td>' + formatINR(m.amountCharged || 0) + '</td>' +
          '<td><span class="badge badge-success">' + (m.status || 'Booked') + '</span></td>' +
        '</tr>';
      }).join('');
    }
  }).catch(function() {});
}

// Load Desks
function loadDesks() {
  var type = document.getElementById('filter-desk-type').value;
  var status = document.getElementById('filter-desk-status').value;
  var search = document.getElementById('search-desks').value;
  callApi('desks.list', { deskType: type, status: status, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.desks = res.data.desks || [];
    renderDesksTable(APP_STATE.desks);
    populateDeskSelects(APP_STATE.desks);
  }).catch(function() {});
}

function renderDesksTable(desks) {
  var tbody = document.getElementById('desks-tbody');
  if (!desks.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No desks or rooms found. Click "+ Add Workstation / Room".</td></tr>';
    return;
  }
  tbody.innerHTML = desks.map(function(d) {
    var statBadge = d.status === 'Available' ? 'badge-success' :
                   (d.status === 'Occupied / Reserved' ? 'badge-primary' : 'badge-danger');
    var typeBadge = d.deskType === 'Private Cabin' ? 'badge-primary' :
                   (d.deskType === 'Meeting Room' ? 'badge-warning' : 'badge-neutral');
    var btnText = d.status === 'Available' ? 'Reserve' : 'Make Available';
    return '<tr>' +
      '<td><strong>' + d.id + '</strong></td>' +
      '<td><div style="font-weight: 600;">' + d.deskNumber + '</div></td>' +
      '<td><span class="badge ' + typeBadge + '">' + d.deskType + '</span></td>' +
      '<td>' + (d.floorZone || 'Ground Floor') + '</td>' +
      '<td>' + (d.dailyPassRate ? formatINR(d.dailyPassRate) : '—') + '</td>' +
      '<td>' + (d.monthlyRetainerRate ? formatINR(d.monthlyRetainerRate) : '—') + '</td>' +
      '<td>' + (d.hourlyMeetingRate ? formatINR(d.hourlyMeetingRate) + '/h' : '—') + '</td>' +
      '<td><span style="font-size: 11px; color: var(--text-muted);">' + (d.amenities || '') + '</span></td>' +
      '<td><span class="badge ' + statBadge + '">' + d.status + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-toggle-desk" data-id="' + d.id + '" data-status="' + d.status + '">' + btnText + '</button></td>' +
    '</tr>';
  }).join('');
}

// Load Members
function loadMembers() {
  var plan = document.getElementById('filter-member-plan').value;
  var status = document.getElementById('filter-member-status').value;
  var search = document.getElementById('search-members').value;
  callApi('members.list', { planType: plan, status: status, search: search }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.members = res.data.members || [];
    renderMembersTable(APP_STATE.members);
    populateMemberSelects(APP_STATE.members);
  }).catch(function() {});
}

function renderMembersTable(members) {
  var tbody = document.getElementById('members-tbody');
  if (!members.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No member companies registered. Click "+ Register Member Company".</td></tr>';
    return;
  }
  tbody.innerHTML = members.map(function(m) {
    var statBadge = m.status === 'Active Member' ? 'badge-success' : 'badge-neutral';
    return '<tr>' +
      '<td><strong>' + m.id + '</strong></td>' +
      '<td><div style="font-weight: 600;">' + m.companyName + '</div><div style="font-size: 11px; color: var(--text-dim);">' + m.brandName + '</div></td>' +
      '<td><div>' + m.primaryContact + '</div><div style="font-size: 11px; color: var(--text-dim);">' + m.contactPhone + '</div></td>' +
      '<td><div>' + (m.contactEmail || '') + '</div><div style="font-size: 11px; color: var(--text-dim);">' + (m.gstin || 'No GSTIN') + '</div></td>' +
      '<td><span class="badge badge-primary">' + m.planType + '</span></td>' +
      '<td>' + (m.activeDesksCount || 1) + ' Desks</td>' +
      '<td>' + formatINR(m.securityDepositAmount || 0) + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + m.status + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-open-wa" data-member-id="' + m.id + '" title="Send WhatsApp">📱 WA</button></td>' +
    '</tr>';
  }).join('');
}

// Load Bookings
function loadBookings() {
  var memberId = document.getElementById('filter-booking-member').value;
  var status = document.getElementById('filter-booking-status').value;
  callApi('bookings.list', { memberId: memberId, bookingStatus: status }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.bookings = res.data.bookings || [];
    renderBookingsTable(APP_STATE.bookings);
  }).catch(function() {});
}

function renderBookingsTable(bookings) {
  var tbody = document.getElementById('bookings-tbody');
  if (!bookings.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No bookings recorded.</td></tr>';
    return;
  }
  tbody.innerHTML = bookings.map(function(b) {
    var statusBadge = b.bookingStatus === 'Checked In' ? 'badge-success' :
                     (b.bookingStatus === 'Confirmed' ? 'badge-primary' : 'badge-neutral');
    return '<tr>' +
      '<td><strong>' + b.id + '</strong></td>' +
      '<td>' + b.bookingDate + '</td>' +
      '<td><div>' + b.visitorName + '</div><div style="font-size: 11px; color: var(--text-dim);">' + b.memberId + '</div></td>' +
      '<td><strong>' + b.deskId + '</strong></td>' +
      '<td><span class="badge badge-neutral">' + b.bookingType + '</span></td>' +
      '<td>' + b.startTime + ' - ' + b.endTime + '</td>' +
      '<td>' + b.paymentStatus + '</td>' +
      '<td><span class="badge ' + statusBadge + '">' + b.bookingStatus + '</span></td>' +
      '<td><button class="btn btn-secondary btn-sm btn-toggle-checkin" data-id="' + b.id + '" data-status="' + b.bookingStatus + '">' + (b.bookingStatus === 'Checked In' ? 'Complete' : 'Check In') + '</button></td>' +
    '</tr>';
  }).join('');
}

// Load Meetings
function loadMeetings() {
  var roomId = document.getElementById('filter-meeting-room').value;
  var date = document.getElementById('filter-meeting-date').value;
  callApi('meetings.list', { deskId: roomId, reservationDate: date }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.meetings = res.data.meetings || [];
    renderMeetingsTable(APP_STATE.meetings);
  }).catch(function() {});
}

function renderMeetingsTable(meetings) {
  var tbody = document.getElementById('meetings-tbody');
  if (!meetings.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No meeting room reservations found.</td></tr>';
    return;
  }
  tbody.innerHTML = meetings.map(function(m) {
    var statBadge = m.status === 'Booked' ? 'badge-warning' :
                   (m.status === 'Completed' ? 'badge-success' : 'badge-neutral');
    return '<tr>' +
      '<td><strong>' + m.id + '</strong></td>' +
      '<td>' + m.reservationDate + '</td>' +
      '<td><strong>' + m.deskId + '</strong></td>' +
      '<td>' + m.memberId + '</td>' +
      '<td><div style="font-weight: 600;">' + m.meetingTitle + '</div></td>' +
      '<td><span class="badge badge-primary">' + m.timeSlot + '</span></td>' +
      '<td>' + m.durationHours + 'h</td>' +
      '<td>' + formatINR(m.amountCharged || 0) + '</td>' +
      '<td><span class="badge ' + statBadge + '">' + m.status + '</span></td>' +
      '<td>' +
        (m.status !== 'Cancelled' ?
          '<button class="btn btn-secondary btn-sm btn-cancel-meeting" data-id="' + m.id + '">Cancel</button>' :
          '<span style="font-size: 11px; color: var(--text-dim);">Cancelled</span>') +
      '</td>' +
    '</tr>';
  }).join('');
}

// Load Invoices
function loadInvoices() {
  var memberId = document.getElementById('filter-invoice-member').value;
  var status = document.getElementById('filter-invoice-status').value;
  callApi('invoices.list', { memberId: memberId, paymentStatus: status }).then(function(res) {
    if (!res || !res.ok) return;
    APP_STATE.invoices = res.data.invoices || [];
    renderInvoicesTable(APP_STATE.invoices);
  }).catch(function() {});
}

function renderInvoicesTable(invoices) {
  var tbody = document.getElementById('invoices-tbody');
  if (!invoices.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No member invoices generated.</td></tr>';
    return;
  }
  tbody.innerHTML = invoices.map(function(inv) {
    var statBadge = inv.paymentStatus === 'Paid in Full' ? 'badge-success' :
                   (inv.paymentStatus === 'Overdue' ? 'badge-danger' : 'badge-warning');
    return '<tr>' +
      '<td><strong>' + inv.id + '</strong></td>' +
      '<td>' + inv.memberId + '</td>' +
      '<td>' + inv.billingMonth + '</td>' +
      '<td>' + formatINR(inv.deskRentalAmount || 0) + '</td>' +
      '<td>' + formatINR(inv.meetingRoomAddonAmount || 0) + '</td>' +
      '<td>' + formatINR(inv.printingCafeteriaAmount || 0) + '</td>' +
      '<td>' + formatINR(inv.gstAmount || 0) + '</td>' +
      '<td><strong>' + formatINR(inv.grossTotalAmount || 0) + '</strong></td>' +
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
function populateMemberSelects(members) {
  var selects = ['filter-booking-member', 'filter-invoice-member', 'b-member-select', 'mtg-member-select', 'inv-member-select', 'wa-member-select'];
  selects.forEach(function(selId) {
    var sel = document.getElementById(selId);
    if (!sel) return;
    var isFilter = selId.startsWith('filter-');
    var curVal = sel.value;
    var opts = isFilter ? '<option value="">All Member Companies</option>' : '<option value="">-- Choose Member Company --</option>';
    members.forEach(function(m) {
      opts += '<option value="' + m.id + '">' + m.companyName + ' (' + m.brandName + ')</option>';
    });
    sel.innerHTML = opts;
    if (curVal) sel.value = curVal;
  });
}

function populateDeskSelects(desks) {
  // General desks for bookings
  var bDeskSel = document.getElementById('b-desk-select');
  if (bDeskSel) {
    var curVal = bDeskSel.value;
    var opts = '<option value="">-- Choose Workstation / Cabin --</option>';
    desks.forEach(function(d) {
      opts += '<option value="' + d.id + '">' + d.deskNumber + ' (' + d.deskType + ' - ' + d.floorZone + ')</option>';
    });
    bDeskSel.innerHTML = opts;
    if (curVal) bDeskSel.value = curVal;
  }

  // Meeting rooms specifically
  var mtgRoomSel = document.getElementById('mtg-room-select');
  var filterMtgRoom = document.getElementById('filter-meeting-room');
  var meetingDesks = desks.filter(d => d.deskType === 'Meeting Room' || d.deskType === 'Private Cabin');

  if (mtgRoomSel) {
    var curVal2 = mtgRoomSel.value;
    var opts2 = '<option value="">-- Select Meeting Room / Boardroom --</option>';
    meetingDesks.forEach(function(d) {
      opts2 += '<option value="' + d.id + '">' + d.deskNumber + ' (₹' + (d.hourlyMeetingRate || 600) + '/h)</option>';
    });
    mtgRoomSel.innerHTML = opts2;
    if (curVal2) mtgRoomSel.value = curVal2;
  }

  if (filterMtgRoom) {
    var curVal3 = filterMtgRoom.value;
    var opts3 = '<option value="">All Meeting Rooms & Boardrooms</option>';
    meetingDesks.forEach(function(d) {
      opts3 += '<option value="' + d.id + '">' + d.deskNumber + '</option>';
    });
    filterMtgRoom.innerHTML = opts3;
    if (curVal3) filterMtgRoom.value = curVal3;
  }
}

// WhatsApp Handlers
var currentWATemplates = null;
function openWhatsAppForMember(memberId) {
  document.getElementById('wa-member-select').value = memberId;
  loadWhatsAppTemplates(memberId);
  openModal('modal-whatsapp');
}

function loadWhatsAppTemplates(memberId) {
  if (!memberId) return;
  callApi('whatsapp.getTemplates', { memberId: memberId }).then(function(res) {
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
  var btnDashBkgs = document.getElementById('btn-dash-view-bookings');
  if (btnDashBkgs) btnDashBkgs.onclick = function() { showView('bookings'); };
  var btnDashMtgs = document.getElementById('btn-dash-view-meetings');
  if (btnDashMtgs) btnDashMtgs.onclick = function() { showView('meetings'); };

  // Quick Action Buttons in Header
  document.getElementById('btn-quick-wa').onclick = function() {
    var members = APP_STATE.members || [];
    if (members.length) {
      openWhatsAppForMember(members[0].id);
    } else {
      openModal('modal-whatsapp');
    }
  };
  document.getElementById('btn-quick-booking').onclick = function() {
    document.getElementById('b-date').value = localDate();
    openModal('modal-booking');
  };
  document.getElementById('btn-quick-meeting').onclick = function() {
    document.getElementById('mtg-date').value = localDate();
    openModal('modal-meeting');
  };
  document.getElementById('btn-quick-member').onclick = function() { openModal('modal-member'); };

  // Section Action Buttons
  document.getElementById('btn-add-desk').onclick = function() { openModal('modal-desk'); };
  document.getElementById('btn-add-member').onclick = function() { openModal('modal-member'); };
  document.getElementById('btn-add-booking').onclick = function() {
    document.getElementById('b-date').value = localDate();
    openModal('modal-booking');
  };
  document.getElementById('btn-add-meeting').onclick = function() {
    document.getElementById('mtg-date').value = localDate();
    openModal('modal-meeting');
  };
  document.getElementById('btn-add-invoice').onclick = function() {
    document.getElementById('inv-month').value = localMonth();
    openModal('modal-invoice');
  };

  // Modal close buttons
  var closeBtns = document.querySelectorAll('[data-close]');
  for (var c = 0; c < closeBtns.length; c++) {
    closeBtns[c].onclick = function() {
      closeModal(this.dataset.close);
    };
  }

  // Event delegation on table bodies
  document.getElementById('desks-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-toggle-desk');
    if (!btn) return;
    var id = btn.dataset.id;
    var cur = btn.dataset.status;
    var next = cur === 'Available' ? 'Occupied / Reserved' : 'Available';
    callApi('desks.updateStatus', { id: id, status: next }).then(function(res) {
      if (res && res.ok) {
        showToast('Desk status updated to ' + next);
        loadDesks();
        loadDashboard();
      }
    });
  };

  document.getElementById('members-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-open-wa');
    if (!btn) return;
    openWhatsAppForMember(btn.dataset.memberId);
  };

  document.getElementById('bookings-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-toggle-checkin');
    if (!btn) return;
    var id = btn.dataset.id;
    var cur = btn.dataset.status;
    var next = cur === 'Checked In' ? 'Completed' : 'Checked In';
    callApi('bookings.updateStatus', { id: id, bookingStatus: next }).then(function(res) {
      if (res && res.ok) {
        showToast('Booking status updated: ' + next);
        loadBookings();
        loadDashboard();
      }
    });
  };

  document.getElementById('meetings-tbody').onclick = function(e) {
    var btn = e.target.closest('.btn-cancel-meeting');
    if (!btn) return;
    var id = btn.dataset.id;
    if (!confirm('Cancel meeting room reservation ' + id + '?')) return;
    callApi('meetings.cancel', { id: id }).then(function(res) {
      if (res && res.ok) {
        showToast('Meeting reservation cancelled.');
        loadMeetings();
        loadDashboard();
      }
    });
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
  document.getElementById('form-desk').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      deskNumber: document.getElementById('d-number').value,
      deskType: document.getElementById('d-type').value,
      floorZone: document.getElementById('d-floor').value,
      dailyPassRate: document.getElementById('d-daily').value,
      monthlyRetainerRate: document.getElementById('d-monthly').value,
      hourlyMeetingRate: document.getElementById('d-hourly').value,
      amenities: document.getElementById('d-amenities').value
    };
    callApi('desks.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Workstation added: ' + res.data.desk.id);
        closeModal('modal-desk');
        document.getElementById('form-desk').reset();
        loadDesks();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-member').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      companyName: document.getElementById('m-company').value,
      brandName: document.getElementById('m-brand').value,
      primaryContact: document.getElementById('m-contact').value,
      contactPhone: document.getElementById('m-phone').value,
      contactEmail: document.getElementById('m-email').value,
      gstin: document.getElementById('m-gstin').value,
      planType: document.getElementById('m-plan').value,
      activeDesksCount: document.getElementById('m-desks').value,
      securityDepositAmount: document.getElementById('m-deposit').value
    };
    callApi('members.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Member company registered: ' + res.data.member.id);
        closeModal('modal-member');
        document.getElementById('form-member').reset();
        loadMembers();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-booking').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      memberId: document.getElementById('b-member-select').value,
      deskId: document.getElementById('b-desk-select').value,
      bookingDate: document.getElementById('b-date').value,
      bookingType: document.getElementById('b-type').value,
      startTime: document.getElementById('b-start').value,
      endTime: document.getElementById('b-end').value,
      visitorName: document.getElementById('b-visitor').value,
      paymentStatus: document.getElementById('b-payment').value
    };
    callApi('bookings.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Booking confirmed: ' + res.data.booking.id);
        closeModal('modal-booking');
        document.getElementById('form-booking').reset();
        loadBookings();
        loadDesks();
        loadDashboard();
      }
    });
  };

  document.getElementById('form-meeting').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      deskId: document.getElementById('mtg-room-select').value,
      memberId: document.getElementById('mtg-member-select').value,
      reservationDate: document.getElementById('mtg-date').value,
      timeSlot: document.getElementById('mtg-timeslot').value,
      meetingTitle: document.getElementById('mtg-title').value,
      durationHours: document.getElementById('mtg-duration').value
    };
    callApi('meetings.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Meeting room reserved: ' + res.data.meeting.id);
        closeModal('modal-meeting');
        document.getElementById('form-meeting').reset();
        loadMeetings();
        loadDashboard();
      } else {
        alert('Reservation Conflict: ' + (res && res.error ? (res.error.message || res.error) : 'Cannot book room'));
      }
    }).catch(function(err) {
      alert('Reservation Error: ' + err.message);
    });
  };

  document.getElementById('form-invoice').onsubmit = function(e) {
    e.preventDefault();
    var data = {
      memberId: document.getElementById('inv-member-select').value,
      billingMonth: document.getElementById('inv-month').value,
      deskRentalAmount: document.getElementById('inv-deskrent').value,
      meetingRoomAddonAmount: document.getElementById('inv-meetingaddon').value,
      printingCafeteriaAmount: document.getElementById('inv-cafeprinting').value
    };
    callApi('invoices.create', data).then(function(res) {
      if (res && res.ok) {
        showToast('Member invoice generated: ' + res.data.invoice.id);
        closeModal('modal-invoice');
        document.getElementById('form-invoice').reset();
        loadInvoices();
        loadDashboard();
      }
    });
  };

  // Settings: Seed Sample Data
  document.getElementById('btn-settings-seed').onclick = function() {
    if (!confirm('Seed realistic sample workstations, member companies, bookings, and meeting reservations?')) return;
    callApi('admin.seed', {}).then(function(res) {
      if (res && res.ok) {
        showToast('Sample coworking records seeded successfully.');
        loadDashboard();
        loadDesks();
        loadMembers();
        loadBookings();
        loadMeetings();
        loadInvoices();
      }
    });
  };

  // WhatsApp listeners
  document.getElementById('wa-member-select').onchange = function() {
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
  document.getElementById('filter-desk-type').onchange = loadDesks;
  document.getElementById('filter-desk-status').onchange = loadDesks;
  document.getElementById('search-desks').oninput = loadDesks;
  document.getElementById('filter-member-plan').onchange = loadMembers;
  document.getElementById('filter-member-status').onchange = loadMembers;
  document.getElementById('search-members').oninput = loadMembers;
  document.getElementById('filter-booking-member').onchange = loadBookings;
  document.getElementById('filter-booking-status').onchange = loadBookings;
  document.getElementById('filter-meeting-room').onchange = loadMeetings;
  document.getElementById('filter-meeting-date').onchange = loadMeetings;
  document.getElementById('filter-invoice-member').onchange = loadInvoices;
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
  loadDesks();
  loadMembers();
  loadBookings();
  loadMeetings();
  loadInvoices();
});
</script>
</body>
</html>`;

const targetFile = path.join(APP_ROOT, 'src/Index.html');
fs.writeFileSync(targetFile, htmlContent, 'utf8');
console.log(`Successfully generated ${targetFile} (${Math.round(htmlContent.length / 1024)} KB)`);
