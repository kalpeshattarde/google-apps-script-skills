import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const SHARED_CORE = path.join(REPO_ROOT, 'shared/kit/core');

const CORE_MODULES = [
  'Accounts.gs',
  'Api.gs',
  'Auth.gs',
  'Branding.gs',
  'Db.gs',
  'Log.gs',
  'Messaging.gs',
  'Notifications.gs',
  'People.gs',
  'Settings.gs',
  'Triggers.gs',
  'Utils.gs',
  'Validate.gs',
  'WebApp.gs'
];

const configHeader = `/** AKcelerateHQ Security Guard & Facility Staffing Manager - consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Security Guard & Facility Staffing Manager',
  MENU_LABEL: 'Security Desk',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ Facility Security & Protection Services',
    COLOR: '#1e3a8a', // Midnight Navy & Tactical Blue
    LOGO_URL: '',
    LOCALE: 'en-IN',
    CURRENCY: 'INR',
    SUPPORT_EMAIL: ''
  }),
  AUTH_MODE: 'domain',
  HOME_PAGE: 'Index',
  SPREADSHEET_ID: '',

  DEFAULT_COUNTRY_CODE: '91',
  NATIONAL_NUMBER_LENGTH: 10,

  LOG_SHEET: '_Logs',
  LOG_MAX_ROWS: 5000,
  JOBS_SHEET: '_Jobs',
  INBOX_SHEET: '_Inbox',
  USERS_SHEET: '_Users',
  ASSETS_SHEET: '_Assets',

  ROLES: ['none', 'customer', 'viewer', 'editor', 'admin'],
  DEFAULT_ROLE: 'none',

  BOOTSTRAP_ADMINS: [],

  LOG_TO_SHEET: true,
  LOG_USER_EMAIL: false,

  STORAGE_PREFIX: 'GUARD_',

  SETTINGS: Object.freeze({
    DIGEST_EMAIL: '',
    STANDARD_SHIFT_HOURS: '12',
    GST_PERCENT: '18',
    UPI_PAYMENT_VPA: 'security@akceleratehq',
    CURRENCY_SYMBOL: '₹'
  })
});

const PAGES = {
  Index: { title: '', minRole: 'none' }
};

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSecret_(key) {
  return PropertiesService.getScriptProperties().getProperty(key) || '';
}

function getSetting_(key, fallback) {
  const v = PropertiesService.getScriptProperties().getProperty('SETTING_' + key);
  return v !== null && v !== undefined && v !== '' ? v : fallback;
}

function authMode_() {
  return APP.AUTH_MODE;
}

function tz_() {
  return Session.getScriptTimeZone() || 'Asia/Kolkata';
}

function kitModules_() {
  return [
    typeof PeopleModule !== 'undefined' ? PeopleModule : null,
    typeof SettingsModule !== 'undefined' ? SettingsModule : null,
    typeof NotificationsModule !== 'undefined' ? NotificationsModule : null,
    typeof AccountsModule !== 'undefined' ? AccountsModule : null
  ].filter(Boolean);
}
`;

const guardModule = `// ============================================================================
// MODULE: SecurityStaffingModule.gs
// ============================================================================

const SecurityStaffingModule = (() => {
  function toDateString_(val) {
    if (!val) return '';
    if (typeof val === 'string' && val.length === 10) return val;
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function todayStr_() {
    return toDateString_(new Date());
  }

  function nextSeq_(prefixKey, prefixStr, pad) {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sp = PropertiesService.getScriptProperties();
      const key = 'SEQ_' + prefixKey;
      const cur = parseInt(sp.getProperty(key) || '0', 10) + 1;
      sp.setProperty(key, String(cur));
      return prefixStr + String(cur).padStart(pad || 3, '0');
    } finally {
      lock.releaseLock();
    }
  }

  function nextYearSeq_(prefixKey, prefixStr) {
    const year = new Date().getFullYear();
    const seq = nextSeq_(prefixKey + '_' + year, '', 3);
    return prefixStr + year + '-' + seq;
  }

  function getDashboard(params, ctx) {
    const guards = Db.all('GuardProfiles') || [];
    const sites = Db.all('ClientSites') || [];
    const deployments = Db.all('DutyDeployments') || [];
    const incidents = Db.all('IncidentReports') || [];
    const invoices = Db.all('MonthlyInvoices') || [];

    const activeGuardsCount = guards.filter(g => g.status === 'Active On-Duty').length;
    const activeSitesCount = sites.filter(s => s.status === 'Active Retainer').length;
    const totalDeploymentsCount = deployments.length;

    let openIncidentsCount = 0;
    for (const inc of incidents) {
      if (inc.status === 'Reported' || inc.status === 'Investigated') {
        openIncidentsCount++;
      }
    }

    let mtdRevenue = 0;
    for (const inv of invoices) {
      mtdRevenue += Number(inv.grossInvoiceAmount || 0);
    }

    let presentShifts = 0;
    for (const d of deployments) {
      if (d.attendanceStatus === 'Present' || d.attendanceStatus === 'Reliever Deployed') {
        presentShifts++;
      }
    }
    const attendanceRate = totalDeploymentsCount > 0 ? Math.round((presentShifts / totalDeploymentsCount) * 100) : 100;

    return {
      kpis: {
        activeGuardsCount,
        activeSitesCount,
        totalDeploymentsCount,
        openIncidentsCount,
        mtdRevenue,
        attendanceRate
      },
      recentDeployments: deployments.slice(-8).reverse(),
      openIncidents: incidents.filter(i => i.status !== 'Action Resolved').slice(-5)
    };
  }

  function listGuards(params, ctx) {
    let rows = Db.all('GuardProfiles') || [];
    if (params && params.status) {
      rows = rows.filter(r => r.status === params.status);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      rows = rows.filter(r =>
        (r.fullName && r.fullName.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q)) ||
        (r.phone && r.phone.toLowerCase().includes(q)) ||
        (r.guardRole && r.guardRole.toLowerCase().includes(q))
      );
    }
    return { guards: rows };
  }

  function createGuard(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Guard payload is required.');
    if (!params.fullName) throw new AppError('BAD_REQUEST', 'Guard full name is required.');
    if (!params.phone) throw new AppError('BAD_REQUEST', 'Guard phone number is required.');

    const id = nextSeq_('GUARD', 'GRD-', 3);
    const record = {
      id,
      fullName: String(params.fullName).trim(),
      phone: String(params.phone).trim(),
      aadhaarNo: String(params.aadhaarNo || '').trim(),
      psaraLicenseNumber: String(params.psaraLicenseNumber || '').trim(),
      guardRole: params.guardRole || 'Unarmed Guard',
      exServiceman: params.exServiceman || 'No',
      uniformIssued: params.uniformIssued || 'Full Kit Issued',
      dailyShiftRate: Number(params.dailyShiftRate || 650),
      status: params.status || 'Active On-Duty',
      joinedDate: toDateString_(params.joinedDate) || todayStr_()
    };

    Db.create('GuardProfiles', record);
    return { guard: record };
  }

  function updateGuardStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Guard id is required.');
    const guard = Db.get('GuardProfiles', params.id);
    if (!guard) throw new AppError('NOT_FOUND', 'Guard not found: ' + params.id);

    const updates = {};
    if (params.status) updates.status = params.status;
    if (params.uniformIssued) updates.uniformIssued = params.uniformIssued;
    if (params.dailyShiftRate) updates.dailyShiftRate = Number(params.dailyShiftRate);

    const updated = Db.update('GuardProfiles', guard.id, updates);
    return { guard: updated };
  }

  function listSites(params, ctx) {
    let rows = Db.all('ClientSites') || [];
    if (params && params.status) {
      rows = rows.filter(r => r.status === params.status);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      rows = rows.filter(r =>
        (r.clientName && r.clientName.toLowerCase().includes(q)) ||
        (r.siteName && r.siteName.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q))
      );
    }
    return { sites: rows };
  }

  function createSite(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Site payload is required.');
    if (!params.clientName) throw new AppError('BAD_REQUEST', 'Client name is required.');
    if (!params.siteName) throw new AppError('BAD_REQUEST', 'Site name is required.');

    const id = nextSeq_('SITE', 'STE-', 3);
    const record = {
      id,
      clientName: String(params.clientName).trim(),
      siteName: String(params.siteName).trim(),
      siteAddress: String(params.siteAddress || '').trim(),
      contactPerson: String(params.contactPerson || '').trim(),
      contactPhone: String(params.contactPhone || '').trim(),
      contactEmail: String(params.contactEmail || '').trim(),
      requiredGuardsDay: Number(params.requiredGuardsDay || 2),
      requiredGuardsNight: Number(params.requiredGuardsNight || 2),
      shiftDurationHours: Number(params.shiftDurationHours || 12),
      billingRatePerGuardMonth: Number(params.billingRatePerGuardMonth || 24000),
      contractStartDate: toDateString_(params.contractStartDate) || todayStr_(),
      contractEndDate: toDateString_(params.contractEndDate) || '',
      status: params.status || 'Active Retainer'
    };

    Db.create('ClientSites', record);
    return { site: record };
  }

  function updateSiteStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Site id is required.');
    const site = Db.get('ClientSites', params.id);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.id);

    const updates = {};
    if (params.status) updates.status = params.status;
    if (params.requiredGuardsDay !== undefined) updates.requiredGuardsDay = Number(params.requiredGuardsDay);
    if (params.requiredGuardsNight !== undefined) updates.requiredGuardsNight = Number(params.requiredGuardsNight);
    if (params.billingRatePerGuardMonth !== undefined) updates.billingRatePerGuardMonth = Number(params.billingRatePerGuardMonth);

    const updated = Db.update('ClientSites', site.id, updates);
    return { site: updated };
  }

  function getSite(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Site id is required.');
    const site = Db.get('ClientSites', params.id);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.id);

    const deployments = (Db.all('DutyDeployments') || []).filter(d => d.siteId === site.id);
    const incidents = (Db.all('IncidentReports') || []).filter(i => i.siteId === site.id);
    const invoices = (Db.all('MonthlyInvoices') || []).filter(i => i.siteId === site.id);

    return {
      site,
      deployments,
      incidents,
      invoices
    };
  }

  function listDeployments(params, ctx) {
    let rows = Db.all('DutyDeployments') || [];
    if (params && params.siteId) {
      rows = rows.filter(r => r.siteId === params.siteId);
    }
    if (params && params.guardId) {
      rows = rows.filter(r => r.guardId === params.guardId);
    }
    if (params && params.attendanceStatus) {
      rows = rows.filter(r => r.attendanceStatus === params.attendanceStatus);
    }
    return { deployments: rows };
  }

  function createDeployment(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Deployment payload is required.');
    if (!params.siteId) throw new AppError('BAD_REQUEST', 'Site id is required.');
    if (!params.guardId) throw new AppError('BAD_REQUEST', 'Guard id is required.');

    const site = Db.get('ClientSites', params.siteId);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.siteId);
    const guard = Db.get('GuardProfiles', params.guardId);
    if (!guard) throw new AppError('NOT_FOUND', 'Guard not found: ' + params.guardId);

    const id = nextYearSeq_('DEPLOY', 'DEP-');
    const record = {
      id,
      deploymentDate: toDateString_(params.deploymentDate) || todayStr_(),
      siteId: site.id,
      guardId: guard.id,
      shiftType: params.shiftType || 'Day Shift (08:00 - 20:00)',
      postLocation: String(params.postLocation || 'Main Gate Boom Barrier').trim(),
      attendanceStatus: params.attendanceStatus || 'Present',
      supervisorRemarks: String(params.supervisorRemarks || 'Turnout sharp, uniform complete.').trim()
    };

    Db.create('DutyDeployments', record);
    return { deployment: record };
  }

  function updateAttendance(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Deployment id is required.');
    const dep = Db.get('DutyDeployments', params.id);
    if (!dep) throw new AppError('NOT_FOUND', 'Deployment not found: ' + params.id);

    const updates = {};
    if (params.attendanceStatus) updates.attendanceStatus = params.attendanceStatus;
    if (params.supervisorRemarks) updates.supervisorRemarks = String(params.supervisorRemarks).trim();

    const updated = Db.update('DutyDeployments', dep.id, updates);
    return { deployment: updated };
  }

  function listIncidents(params, ctx) {
    let rows = Db.all('IncidentReports') || [];
    if (params && params.siteId) {
      rows = rows.filter(r => r.siteId === params.siteId);
    }
    if (params && params.severity) {
      rows = rows.filter(r => r.severity === params.severity);
    }
    return { incidents: rows };
  }

  function createIncident(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Incident payload is required.');
    if (!params.siteId) throw new AppError('BAD_REQUEST', 'Site id is required.');
    if (!params.incidentType) throw new AppError('BAD_REQUEST', 'Incident type is required.');

    const site = Db.get('ClientSites', params.siteId);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.siteId);

    const id = nextSeq_('INC', 'INC-', 3);
    const record = {
      id,
      siteId: site.id,
      reportedDate: toDateString_(params.reportedDate) || todayStr_(),
      incidentType: params.incidentType,
      severity: params.severity || 'Medium',
      incidentDetails: String(params.incidentDetails || '').trim(),
      actionTaken: String(params.actionTaken || 'Guard intervened and notified site supervisor.').trim(),
      reportedByGuard: String(params.reportedByGuard || 'On-Duty Guard').trim(),
      status: params.status || 'Reported'
    };

    Db.create('IncidentReports', record);
    return { incident: record };
  }

  function updateIncidentStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Incident id is required.');
    const inc = Db.get('IncidentReports', params.id);
    if (!inc) throw new AppError('NOT_FOUND', 'Incident not found: ' + params.id);

    const updates = {};
    if (params.status) updates.status = params.status;
    if (params.actionTaken) updates.actionTaken = String(params.actionTaken).trim();

    const updated = Db.update('IncidentReports', inc.id, updates);
    return { incident: updated };
  }

  function listInvoices(params, ctx) {
    let rows = Db.all('MonthlyInvoices') || [];
    if (params && params.siteId) {
      rows = rows.filter(r => r.siteId === params.siteId);
    }
    if (params && params.paymentStatus) {
      rows = rows.filter(r => r.paymentStatus === params.paymentStatus);
    }
    return { invoices: rows };
  }

  function createInvoice(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Invoice payload is required.');
    if (!params.siteId) throw new AppError('BAD_REQUEST', 'Site id is required.');

    const site = Db.get('ClientSites', params.siteId);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.siteId);

    const id = nextYearSeq_('INV', 'INV-');
    const totalShifts = Number(params.totalShiftsBilled || 60);
    const baseAmount = Number(params.baseStaffingAmount || 96000);
    const overtimeAmount = Number(params.overtimeAmount || 0);
    const subtotal = baseAmount + overtimeAmount;
    const gstAmount = Math.round(subtotal * 0.18);
    const grossInvoiceAmount = subtotal + gstAmount;

    const record = {
      id,
      siteId: site.id,
      billingMonth: params.billingMonth || todayStr_().slice(0, 7),
      totalShiftsBilled: totalShifts,
      baseStaffingAmount: baseAmount,
      overtimeAmount: overtimeAmount,
      gstAmount,
      grossInvoiceAmount,
      paymentStatus: params.paymentStatus || 'Generated',
      paymentDate: ''
    };

    Db.create('MonthlyInvoices', record);
    return { invoice: record };
  }

  function updateInvoiceStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Invoice id is required.');
    const inv = Db.get('MonthlyInvoices', params.id);
    if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found: ' + params.id);

    const updates = {};
    if (params.paymentStatus) updates.paymentStatus = params.paymentStatus;
    if (params.paymentStatus === 'Paid in Full') {
      updates.paymentDate = todayStr_();
    }

    const updated = Db.update('MonthlyInvoices', inv.id, updates);
    return { invoice: updated };
  }

  function getWhatsAppTemplates(params, ctx) {
    if (!params || !params.siteId) throw new AppError('BAD_REQUEST', 'Site id is required.');
    const site = Db.get('ClientSites', params.siteId);
    if (!site) throw new AppError('NOT_FOUND', 'Site not found: ' + params.siteId);

    const deployments = (Db.all('DutyDeployments') || []).filter(d => d.siteId === site.id);
    const presentCount = deployments.filter(d => d.attendanceStatus === 'Present' || d.attendanceStatus === 'Reliever Deployed').length;

    const cleanPhone = String(site.contactPhone || '').replace(/[^0-9]/g, '');
    const phone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;

    // Template 1: Daily Duty Muster Roll to Client
    const tMuster = {
      title: 'Daily Guard Duty Muster Roll',
      text: 'Good morning ' + site.contactPerson + ', greetings from AKcelerateHQ Security. Here is your daily security force deployment muster for ' + site.siteName + ' (' + site.id + '). Total Posts: ' + (site.requiredGuardsDay + site.requiredGuardsNight) + ' guards. On-Duty Attendance: ' + presentCount + ' posts active. Turnout inspected, perimeter secure. Thank you.'
    };

    // Template 2: Critical Incident Alert
    const tIncident = {
      title: 'Security Incident Alert',
      text: 'URGENT SECURITY ALERT - ' + site.siteName + ': A security incident has been logged by on-duty security personnel. Immediate action initiated on ground and site supervisor deployed. Please review the detailed incident log in the client portal or contact operations desk immediately.'
    };

    // Template 3: Monthly Staffing Invoice Notice
    const tInvoice = {
      title: 'Monthly Staffing Billing Invoice',
      text: 'Dear ' + site.contactPerson + ', monthly security staffing invoice for ' + site.siteName + ' is now generated. Total Guard Shifts Billed with 18% GST statement attached. Please process payment as per agreed contract terms to avoid staffing interruption.'
    };

    return {
      phone,
      templates: {
        musterRoll: { ...tMuster, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tMuster.text) },
        incidentAlert: { ...tIncident, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tIncident.text) },
        invoiceNotice: { ...tInvoice, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tInvoice.text) }
      }
    };
  }

  function seedSampleData(params, ctx) {
    requireOwnerOrAdmin_();

    // 1. Guard Profiles
    const sampleGuards = [
      {
        id: 'GRD-001',
        fullName: 'Havildar Rameshwar Yadav (Retd)',
        phone: '+91 55500 00101',
        aadhaarNo: 'XXXX-XXXX-4412',
        psaraLicenseNumber: 'PSARA-MH-2024-9912',
        guardRole: 'Head Guard',
        exServiceman: 'Yes',
        uniformIssued: 'Full Kit Issued',
        dailyShiftRate: 950,
        status: 'Active On-Duty',
        joinedDate: '2025-06-01'
      },
      {
        id: 'GRD-002',
        fullName: 'Suraj Pal Singh',
        phone: '+91 55500 00102',
        aadhaarNo: 'XXXX-XXXX-8821',
        psaraLicenseNumber: 'PSARA-MH-2025-1044',
        guardRole: 'Armed Security Guard',
        exServiceman: 'No',
        uniformIssued: 'Full Kit Issued',
        dailyShiftRate: 850,
        status: 'Active On-Duty',
        joinedDate: '2025-08-15'
      },
      {
        id: 'GRD-003',
        fullName: 'Kavita Shinde',
        phone: '+91 55500 00103',
        aadhaarNo: 'XXXX-XXXX-3399',
        psaraLicenseNumber: 'PSARA-MH-2025-3312',
        guardRole: 'Lady Guard',
        exServiceman: 'No',
        uniformIssued: 'Full Kit Issued',
        dailyShiftRate: 700,
        status: 'Active On-Duty',
        joinedDate: '2025-09-01'
      },
      {
        id: 'GRD-004',
        fullName: 'Pawan Kumar Tiwari',
        phone: '+91 55500 00104',
        aadhaarNo: 'XXXX-XXXX-9910',
        psaraLicenseNumber: 'PSARA-MH-2025-7711',
        guardRole: 'Unarmed Guard',
        exServiceman: 'No',
        uniformIssued: 'Full Kit Issued',
        dailyShiftRate: 650,
        status: 'Active On-Duty',
        joinedDate: '2026-01-10'
      }
    ];

    for (const g of sampleGuards) {
      Db.create('GuardProfiles', g);
    }

    // 2. Client Sites
    const sampleSites = [
      {
        id: 'STE-001',
        clientName: 'Mindspace IT Parks Pvt Ltd',
        siteName: 'Mindspace Cyber City Gate 1 & 2',
        siteAddress: 'Building 4, Airoli East, Navi Mumbai',
        contactPerson: 'Col. Sandeep Bakshi (Head of Security)',
        contactPhone: '+91 55500 00105',
        contactEmail: 'security.ops@example.com',
        requiredGuardsDay: 4,
        requiredGuardsNight: 3,
        shiftDurationHours: 12,
        billingRatePerGuardMonth: 28000,
        contractStartDate: '2026-01-01',
        contractEndDate: '2026-12-31',
        status: 'Active Retainer'
      },
      {
        id: 'STE-002',
        clientName: 'Kalpataru Horizon Co-op Housing Society',
        siteName: 'Kalpataru Horizon Towers A & B',
        siteAddress: 'S.K. Bole Road, Prabhadevi, Mumbai',
        contactPerson: 'Manish Choksi (Society Chairman)',
        contactPhone: '+91 55500 00106',
        contactEmail: 'chairman.society@example.org',
        requiredGuardsDay: 3,
        requiredGuardsNight: 2,
        shiftDurationHours: 12,
        billingRatePerGuardMonth: 24000,
        contractStartDate: '2026-02-01',
        contractEndDate: '2027-01-31',
        status: 'Active Retainer'
      }
    ];

    for (const s of sampleSites) {
      Db.create('ClientSites', s);
    }

    // 3. Duty Deployments
    const sampleDeployments = [
      {
        id: 'DEP-2026-03-001',
        deploymentDate: '2026-03-14',
        siteId: 'STE-001',
        guardId: 'GRD-001',
        shiftType: 'Day Shift (08:00 - 20:00)',
        postLocation: 'Main Gate Boom Barrier & Visitor Reception',
        attendanceStatus: 'Present',
        supervisorRemarks: 'Shift briefing conducted. Visitor passes checked.'
      },
      {
        id: 'DEP-2026-03-002',
        deploymentDate: '2026-03-14',
        siteId: 'STE-001',
        guardId: 'GRD-002',
        shiftType: 'Day Shift (08:00 - 20:00)',
        postLocation: 'Server Room & Executive Lobby',
        attendanceStatus: 'Present',
        supervisorRemarks: 'Armed post verified, 12-bore cartridge count verified.'
      },
      {
        id: 'DEP-2026-03-003',
        deploymentDate: '2026-03-14',
        siteId: 'STE-002',
        guardId: 'GRD-003',
        shiftType: 'Day Shift (08:00 - 20:00)',
        postLocation: 'Tower A Lobby & Resident Intercom',
        attendanceStatus: 'Present',
        supervisorRemarks: 'Resident delivery log maintained.'
      }
    ];

    for (const d of sampleDeployments) {
      Db.create('DutyDeployments', d);
    }

    // 4. Incident Reports
    const sampleIncidents = [
      {
        id: 'INC-001',
        siteId: 'STE-001',
        reportedDate: '2026-03-12',
        incidentType: 'Unauthorized Trespassing',
        severity: 'Medium',
        incidentDetails: 'Unregistered vendor attempted to bypass boom barrier into basement parking.',
        actionTaken: 'Guard intercepted vehicle, inspected badge, escorted off site.',
        reportedByGuard: 'GRD-001 (Havildar Rameshwar Yadav)',
        status: 'Action Resolved'
      }
    ];

    for (const i of sampleIncidents) {
      Db.create('IncidentReports', i);
    }

    // 5. Monthly Invoices
    const sampleInvoices = [
      {
        id: 'INV-2026-02-001',
        siteId: 'STE-001',
        billingMonth: '2026-02',
        totalShiftsBilled: 210,
        baseStaffingAmount: 196000,
        overtimeAmount: 12000,
        gstAmount: 37440,
        grossInvoiceAmount: 245440,
        paymentStatus: 'Submitted to Client',
        paymentDate: ''
      }
    ];

    for (const inv of sampleInvoices) {
      Db.create('MonthlyInvoices', inv);
    }

    return { ok: true, seeded: true };
  }

  return {
    getDashboard,
    listGuards,
    createGuard,
    updateGuardStatus,
    listSites,
    getSite,
    createSite,
    updateSiteStatus,
    listDeployments,
    createDeployment,
    updateAttendance,
    listIncidents,
    createIncident,
    updateIncidentStatus,
    listInvoices,
    createInvoice,
    updateInvoiceStatus,
    getWhatsAppTemplates,
    seedSampleData
  };
})();
`;

const setupAndRouter = `// ============================================================================
// Database Schemas, WebApp Router & Scheduled Digest
// ============================================================================

const SCHEMAS = {
  GuardProfiles: {
    sheet: 'GuardProfiles',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      fullName: { type: 'string', required: true },
      phone: { type: 'string', required: true },
      aadhaarNo: { type: 'string' },
      psaraLicenseNumber: { type: 'string' },
      guardRole: { type: 'string', required: true },
      exServiceman: { type: 'string' },
      uniformIssued: { type: 'string' },
      dailyShiftRate: { type: 'number', required: true },
      status: { type: 'string', required: true },
      joinedDate: { type: 'string' }
    }
  },
  ClientSites: {
    sheet: 'ClientSites',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      clientName: { type: 'string', required: true },
      siteName: { type: 'string', required: true },
      siteAddress: { type: 'string' },
      contactPerson: { type: 'string' },
      contactPhone: { type: 'string' },
      contactEmail: { type: 'string' },
      requiredGuardsDay: { type: 'number' },
      requiredGuardsNight: { type: 'number' },
      shiftDurationHours: { type: 'number' },
      billingRatePerGuardMonth: { type: 'number' },
      contractStartDate: { type: 'string' },
      contractEndDate: { type: 'string' },
      status: { type: 'string' }
    }
  },
  DutyDeployments: {
    sheet: 'DutyDeployments',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      deploymentDate: { type: 'string', required: true },
      siteId: { type: 'string', required: true },
      guardId: { type: 'string', required: true },
      shiftType: { type: 'string', required: true },
      postLocation: { type: 'string' },
      attendanceStatus: { type: 'string', required: true },
      supervisorRemarks: { type: 'string' }
    }
  },
  IncidentReports: {
    sheet: 'IncidentReports',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      siteId: { type: 'string', required: true },
      reportedDate: { type: 'string', required: true },
      incidentType: { type: 'string', required: true },
      severity: { type: 'string', required: true },
      incidentDetails: { type: 'string' },
      actionTaken: { type: 'string' },
      reportedByGuard: { type: 'string' },
      status: { type: 'string' }
    }
  },
  MonthlyInvoices: {
    sheet: 'MonthlyInvoices',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      siteId: { type: 'string', required: true },
      billingMonth: { type: 'string', required: true },
      totalShiftsBilled: { type: 'number' },
      baseStaffingAmount: { type: 'number' },
      overtimeAmount: { type: 'number' },
      gstAmount: { type: 'number' },
      grossInvoiceAmount: { type: 'number' },
      paymentStatus: { type: 'string' },
      paymentDate: { type: 'string' }
    }
  },
  Users: {
    sheet: '_Users',
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true },
      role: { type: 'string', required: true },
      active: { type: 'boolean', required: true }
    }
  },
  Notifications: {
    sheet: '_Notifications',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      recipient: { type: 'email', required: true },
      event: { type: 'string', max: 40 },
      kind: { type: 'enum', values: ['info', 'success', 'warning', 'danger'], default: 'info' },
      title: { type: 'string', required: true, max: 160 },
      body: { type: 'text', max: 1000 },
      link: { type: 'string', max: 500 },
      at: { type: 'datetime', auto: 'create' },
      readAt: { type: 'datetime' }
    }
  },
  NotificationPrefs: {
    sheet: '_NotificationPrefs',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      prefs: { type: 'json' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },
  Credentials: {
    sheet: '_Credentials',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      username: { type: 'string', max: 40, unique: true, pattern: /^[a-z0-9._-]{3,40}$/, patternMessage: '3–40 characters: a-z, 0-9, dot, dash, underscore.' },
      hash: { type: 'string', max: 128 },
      salt: { type: 'string', max: 64 },
      iterations: { type: 'integer', min: 1 },
      mustChange: { type: 'boolean', default: false },
      failedCount: { type: 'integer', default: 0 },
      lockedUntil: { type: 'datetime' },
      resetHash: { type: 'string', max: 128 },
      resetExpires: { type: 'datetime' },
      resetAttempts: { type: 'integer', default: 0 },
      passwordSetAt: { type: 'datetime' },
      lastLoginAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },
  Sessions: {
    sheet: '_Sessions',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true, max: 64 },
      email: { type: 'email', required: true },
      expiresAt: { type: 'datetime', required: true },
      revokedAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },
  Audit: {
    sheet: '_Audit',
    key: 'id',
    internal: true,
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      action: { type: 'string', required: true },
      actor: { type: 'string', required: true },
      entity: { type: 'string', required: true },
      entityId: { type: 'string', required: true },
      details: { type: 'string' },
      createdAt: { type: 'string', required: true }
    }
  }
};

const APP_ROUTES = {
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.getDashboard(p, ctx) },
  'guards.list': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.listGuards(p, ctx) },
  'guards.create': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.createGuard(p, ctx) },
  'guards.updateStatus': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.updateGuardStatus(p, ctx) },
  'sites.list': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.listSites(p, ctx) },
  'sites.get': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.getSite(p, ctx) },
  'sites.create': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.createSite(p, ctx) },
  'sites.updateStatus': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.updateSiteStatus(p, ctx) },
  'deployments.list': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.listDeployments(p, ctx) },
  'deployments.create': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.createDeployment(p, ctx) },
  'deployments.updateAttendance': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.updateAttendance(p, ctx) },
  'incidents.list': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.listIncidents(p, ctx) },
  'incidents.create': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.createIncident(p, ctx) },
  'incidents.updateStatus': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.updateIncidentStatus(p, ctx) },
  'invoices.list': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.listInvoices(p, ctx) },
  'invoices.create': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.createInvoice(p, ctx) },
  'invoices.updateStatus': { role: 'editor', handler: (p, ctx) => SecurityStaffingModule.updateInvoiceStatus(p, ctx) },
  'whatsapp.getTemplates': { role: 'viewer', handler: (p, ctx) => SecurityStaffingModule.getWhatsAppTemplates(p, ctx) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => SecurityStaffingModule.seedSampleData(p, ctx) }
};

// ============================================================================
// MODULE: Setup.gs
// ============================================================================

function setupDatabase() {
  requireOwnerOrAdmin_();
  return setupDatabase_();
}

function setupDatabase_() {
  const ss = getSpreadsheet_();
  const report = [];

  Object.keys(SCHEMAS).forEach(name => {
    const schema = SCHEMAS[name];
    const sheetName = schema.sheet || name;
    let sheet = ss.getSheetByName(sheetName);
    const fields = Object.keys(schema.fields);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      report.push('Created sheet ' + sheetName);
    }
    const lastCol = sheet.getLastColumn();
    const headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
    const missing = fields.filter(f => headers.indexOf(f) === -1);
    if (missing.length) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      report.push(sheetName + ': added columns ' + missing.join(', '));
    }
    const allHeaders = headers.concat(missing);
    sheet.getRange(1, 1, 1, allHeaders.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });

  ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
  if (typeof JOBS_HEADERS !== 'undefined') ensureSheet_(APP.JOBS_SHEET, JOBS_HEADERS);
  if (typeof INBOX_HEADERS !== 'undefined') ensureSheet_(APP.INBOX_SHEET, INBOX_HEADERS);

  const users = ss.getSheetByName(SCHEMAS.Users.sheet);
  const email = Auth.email_();
  if (users && users.getLastRow() < 2 && email && email === effectiveEmail_()) {
    users.getRange(2, 1, 1, 3).setValues([[email, 'admin', true]]);
    Auth.invalidate();
    report.push('Added ' + email + ' as admin');
  }

  Log.info('setup', 'setupDatabase finished', { changes: report });
  Log.flush();
  return report;
}

function seedSampleData(ctx) {
  requireOwnerOrAdmin_();
  return SecurityStaffingModule.seedSampleData({}, ctx);
}

function guardDailyDigest_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    console.warn('Could not acquire lock for guard daily digest');
    return;
  }
  try {
    const digestEmail = getSetting_('DIGEST_EMAIL', '') || effectiveEmail_();
    if (!digestEmail) {
      console.log('No recipient email configured for guard daily digest');
      return;
    }

    const guards = Db.all('GuardProfiles') || [];
    const sites = Db.all('ClientSites') || [];
    const deployments = Db.all('DutyDeployments') || [];
    const incidents = Db.all('IncidentReports') || [];

    const activeGuards = guards.filter(g => g.status === 'Active On-Duty').length;
    const activeSites = sites.filter(s => s.status === 'Active Retainer').length;
    const openIncidents = incidents.filter(i => i.status !== 'Action Resolved').length;

    const subject = '🛡️ Security Guard Force & Staffing Operations Digest - ' + (new Date()).toLocaleDateString('en-IN');
    const body = 'Good Morning Operations Team,\\n\\n' +
      'Here is your executive Guard Force & Facility Security Briefing:\\n\\n' +
      '• Active Guard Personnel On-Duty: ' + activeGuards + '\\n' +
      '• Client Sites & Facilities Protected: ' + activeSites + '\\n' +
      '• Today\\'s Total Post Deployments: ' + deployments.length + '\\n' +
      '• Open Incidents / Flagged Alerts: ' + openIncidents + '\\n\\n' +
      'Monitor real-time post attendance, reliever assignments, and client muster rolls in your Security Desk.\\n\\n' +
      'Best regards,\\n' + APP.NAME;

    MailApp.sendEmail(digestEmail, subject, body);
    console.log('Guard daily digest dispatched to: ' + digestEmail);
  } finally {
    lock.releaseLock();
  }
}
`;

function build() {
  let content = configHeader;

  for (const mod of CORE_MODULES) {
    const file = path.join(SHARED_CORE, mod);
    if (fs.existsSync(file)) {
      const src = fs.readFileSync(file, 'utf8');
      content += '\n// ============================================================================\n// MODULE: ' + mod + '\n// ============================================================================\n\n' + src + '\n';
    }
  }

  content += '\n' + guardModule + '\n' + setupAndRouter;

  const targetFile = path.join(APP_ROOT, 'src/Code.gs');
  fs.writeFileSync(targetFile, content, 'utf8');
  console.log(`Successfully compiled ${targetFile} (${Math.round(content.length / 1024)} KB)`);
}

build();
