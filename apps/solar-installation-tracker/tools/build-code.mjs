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

const configHeader = `/** AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker — consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker',
  MENU_LABEL: 'Solar Desk',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ CleanTech & Solar EPC Solutions',
    COLOR: '#f59e0b', // Solar Amber & Sun Gold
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

  STORAGE_PREFIX: 'SOLAR_',

  SETTINGS: Object.freeze({
    DIGEST_EMAIL: '',
    MAX_EARTHING_RESISTANCE_OHMS: '5.0',
    STANDARD_WARRANTY_YEARS_INVERTER: '10',
    STANDARD_WARRANTY_YEARS_PANELS: '25',
    UPI_PAYMENT_VPA: 'solar@akceleratehq',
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

const solarModule = `// ============================================================================
// MODULE: SolarInstallationModule.gs
// ============================================================================

const SolarInstallationModule = (() => {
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
    const projects = Db.all('Projects') || [];
    const netMeters = Db.all('NetMetering') || [];
    const amcList = Db.all('AMCContracts') || [];
    const visits = Db.all('MaintenanceVisits') || [];

    let totalCapacityKw = 0;
    let commissionedCapacityKw = 0;
    let activeProjectsCount = 0;
    let pendingInspectionsCount = 0;
    let activeAmcCount = 0;
    let pendingVisitsCount = 0;

    for (const p of projects) {
      const kw = Number(p.plantCapacityKw || 0);
      totalCapacityKw += kw;
      if (p.stage === 'Commissioned & Handed Over') {
        commissionedCapacityKw += kw;
      } else {
        activeProjectsCount++;
      }
    }

    for (const nm of netMeters) {
      if (nm.feasibilityStatus === 'Joint Inspection Scheduled' || nm.feasibilityStatus === 'Work Completion Submitted') {
        pendingInspectionsCount++;
      }
    }

    for (const a of amcList) {
      if (a.contractStatus === 'Active') {
        activeAmcCount++;
      }
    }

    for (const v of visits) {
      if (v.status === 'Scheduled' || v.status === 'Issues Flagged') {
        pendingVisitsCount++;
      }
    }

    return {
      kpis: {
        activeProjectsCount,
        totalCapacityKw: Math.round(totalCapacityKw * 10) / 10,
        commissionedCapacityKw: Math.round(commissionedCapacityKw * 10) / 10,
        pendingInspectionsCount,
        activeAmcCount,
        pendingVisitsCount
      },
      recentProjects: projects.slice(-8).reverse(),
      pendingInspections: netMeters.filter(nm => nm.feasibilityStatus !== 'Net Meter Installed & Synchronized').slice(-5)
    };
  }

  function listProjects(params, ctx) {
    let rows = Db.all('Projects') || [];
    if (params && params.stage) {
      rows = rows.filter(r => r.stage === params.stage);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      rows = rows.filter(r =>
        (r.customerName && r.customerName.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q)) ||
        (r.phone && r.phone.toLowerCase().includes(q)) ||
        (r.siteAddress && r.siteAddress.toLowerCase().includes(q))
      );
    }
    return { projects: rows };
  }

  function getProject(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.id);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.id);

    const netMetering = (Db.all('NetMetering') || []).filter(nm => nm.projectId === project.id);
    const equipment = (Db.all('EquipmentBOM') || []).filter(eq => eq.projectId === project.id);
    const amc = (Db.all('AMCContracts') || []).filter(a => a.projectId === project.id);
    const visits = (Db.all('MaintenanceVisits') || []).filter(v => v.projectId === project.id);

    return {
      project,
      netMetering,
      equipment,
      amc,
      visits
    };
  }

  function createProject(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Project payload is required.');
    if (!params.customerName) throw new AppError('BAD_REQUEST', 'Customer name is required.');
    if (!params.phone) throw new AppError('BAD_REQUEST', 'Customer phone number is required.');
    if (!params.plantCapacityKw || Number(params.plantCapacityKw) <= 0) {
      throw new AppError('BAD_REQUEST', 'Valid plant capacity in kW is required.');
    }

    const id = nextYearSeq_('PROJ', 'SLR-');
    const plantCapacityKw = Number(params.plantCapacityKw);
    const totalCost = Number(params.totalCost || 0);
    const subsidyAmount = Number(params.subsidyAmount || 0);
    const netCustomerCost = Math.max(0, totalCost - subsidyAmount);

    const record = {
      id,
      customerName: String(params.customerName).trim(),
      phone: String(params.phone).trim(),
      email: String(params.email || '').trim(),
      siteAddress: String(params.siteAddress || '').trim(),
      plantCapacityKw,
      plantType: params.plantType || 'Residential Rooftop',
      roofAreaSqft: Number(params.roofAreaSqft || (plantCapacityKw * 100)),
      sanctionLoadKw: Number(params.sanctionLoadKw || plantCapacityKw),
      phase: params.phase || (plantCapacityKw > 5 ? 'Three Phase (415V)' : 'Single Phase (230V)'),
      totalCost,
      subsidyAmount,
      netCustomerCost,
      stage: params.stage || 'Survey & Design',
      createdDate: todayStr_()
    };

    Db.create('Projects', record);
    return { project: record };
  }

  function updateProjectStage(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Project id is required.');
    if (!params.stage) throw new AppError('BAD_REQUEST', 'New stage is required.');

    const project = Db.get('Projects', params.id);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.id);

    const validStages = [
      'Survey & Design',
      'Net Metering Application',
      'Structure & Module Installation',
      'Inverter & Electrical Wiring',
      'DISCOM Inspection & Meter Sync',
      'Commissioned & Handed Over'
    ];
    if (!validStages.includes(params.stage)) {
      throw new AppError('BAD_REQUEST', 'Invalid project stage: ' + params.stage);
    }

    // Gate: Commissioning requires Net Meter synchronization details
    if (params.stage === 'Commissioned & Handed Over') {
      const netMeters = (Db.all('NetMetering') || []).filter(nm => nm.projectId === project.id);
      const isSynced = netMeters.some(nm => nm.feasibilityStatus === 'Net Meter Installed & Synchronized' && nm.netMeterSerialNo);
      if (!isSynced) {
        throw new AppError('BAD_REQUEST', 'Cannot commission plant without verified DISCOM bi-directional net meter synchronization.');
      }
    }

    const updated = Db.update('Projects', project.id, { stage: params.stage });
    return { project: updated };
  }

  function listNetMetering(params, ctx) {
    let rows = Db.all('NetMetering') || [];
    if (params && params.projectId) {
      rows = rows.filter(r => r.projectId === params.projectId);
    }
    if (params && params.feasibilityStatus) {
      rows = rows.filter(r => r.feasibilityStatus === params.feasibilityStatus);
    }
    return { netMetering: rows };
  }

  function createNetMetering(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Net metering payload is required.');
    if (!params.projectId) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.projectId);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.projectId);

    const id = nextSeq_('NETMETER', 'NM-', 3);
    const record = {
      id,
      projectId: project.id,
      discomName: String(params.discomName || 'Tata Power').trim(),
      consumerNumber: String(params.consumerNumber || '').trim(),
      applicationNumber: String(params.applicationNumber || '').trim(),
      feasibilityStatus: params.feasibilityStatus || 'Applied',
      netMeterSerialNo: String(params.netMeterSerialNo || '').trim(),
      syncDate: toDateString_(params.syncDate) || ''
    };

    Db.create('NetMetering', record);
    return { netMetering: record };
  }

  function updateNetMeteringStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Net metering record id is required.');
    const nm = Db.get('NetMetering', params.id);
    if (!nm) throw new AppError('NOT_FOUND', 'Net metering record not found: ' + params.id);

    const updates = {};
    if (params.feasibilityStatus) updates.feasibilityStatus = params.feasibilityStatus;
    if (params.netMeterSerialNo) updates.netMeterSerialNo = String(params.netMeterSerialNo).trim();
    if (params.syncDate) updates.syncDate = toDateString_(params.syncDate);
    if (params.feasibilityStatus === 'Net Meter Installed & Synchronized' && !updates.syncDate) {
      updates.syncDate = todayStr_();
    }

    const updated = Db.update('NetMetering', nm.id, updates);
    return { netMetering: updated };
  }

  function listEquipment(params, ctx) {
    let rows = Db.all('EquipmentBOM') || [];
    if (params && params.projectId) {
      rows = rows.filter(r => r.projectId === params.projectId);
    }
    return { equipment: rows };
  }

  function createEquipment(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Equipment payload is required.');
    if (!params.projectId) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.projectId);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.projectId);

    const id = nextSeq_('EQP', 'EQP-', 3);
    const record = {
      id,
      projectId: project.id,
      category: params.category || 'Solar PV Modules',
      makeBrand: String(params.makeBrand || '').trim(),
      modelRating: String(params.modelRating || '').trim(),
      serialNumber: String(params.serialNumber || '').trim(),
      quantity: Number(params.quantity || 1),
      warrantyYears: Number(params.warrantyYears || (params.category === 'Solar PV Modules' ? 25 : 10))
    };

    Db.create('EquipmentBOM', record);
    return { equipment: record };
  }

  function listAMC(params, ctx) {
    let rows = Db.all('AMCContracts') || [];
    if (params && params.projectId) {
      rows = rows.filter(r => r.projectId === params.projectId);
    }
    if (params && params.contractStatus) {
      rows = rows.filter(r => r.contractStatus === params.contractStatus);
    }
    return { amc: rows };
  }

  function createAMC(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'AMC payload is required.');
    if (!params.projectId) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.projectId);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.projectId);

    const id = nextYearSeq_('AMC', 'AMC-');
    const contractYears = Number(params.contractYears || 1);
    const nextScheduledDate = params.nextScheduledDate ? toDateString_(params.nextScheduledDate) : todayStr_();

    const record = {
      id,
      projectId: project.id,
      contractYears,
      annualFee: Number(params.annualFee || 0),
      cleaningFrequency: params.cleaningFrequency || 'Quarterly',
      nextScheduledDate,
      contractStatus: params.contractStatus || 'Active'
    };

    Db.create('AMCContracts', record);
    return { amc: record };
  }

  function renewAMC(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'AMC contract id is required.');
    const amc = Db.get('AMCContracts', params.id);
    if (!amc) throw new AppError('NOT_FOUND', 'AMC contract not found: ' + params.id);

    const addYears = Number(params.additionalYears || 1);
    const updated = Db.update('AMCContracts', amc.id, {
      contractYears: Number(amc.contractYears || 1) + addYears,
      contractStatus: 'Active',
      nextScheduledDate: todayStr_()
    });
    return { amc: updated };
  }

  function listMaintenance(params, ctx) {
    let rows = Db.all('MaintenanceVisits') || [];
    if (params && params.projectId) {
      rows = rows.filter(r => r.projectId === params.projectId);
    }
    if (params && params.amcId) {
      rows = rows.filter(r => r.amcId === params.amcId);
    }
    return { maintenance: rows };
  }

  function createMaintenance(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Maintenance visit payload is required.');
    if (!params.projectId) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.projectId);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.projectId);

    const id = nextSeq_('VISIT', 'VST-', 3);
    const earthingResistance = Number(params.earthingResistanceOhms || 2.4);
    const status = earthingResistance > 5.0 ? 'Issues Flagged' : (params.status || 'Completed');

    const record = {
      id,
      amcId: params.amcId || '',
      projectId: project.id,
      visitDate: toDateString_(params.visitDate) || todayStr_(),
      technicianName: String(params.technicianName || 'Site Engineer').trim(),
      taskType: params.taskType || 'Quarterly Panel Cleaning & Washing',
      earthingResistanceOhms: earthingResistance,
      unitsGeneratedMtdKwh: Number(params.unitsGeneratedMtdKwh || 0),
      observations: String(params.observations || 'Panel surfaces washed, inverter string voltages normal.').trim(),
      status
    };

    Db.create('MaintenanceVisits', record);

    // If linked to an active AMC, advance next scheduled date by 90 days
    if (record.amcId) {
      const amc = Db.get('AMCContracts', record.amcId);
      if (amc) {
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + 90);
        Db.update('AMCContracts', amc.id, { nextScheduledDate: toDateString_(nextDate) });
      }
    }

    return { visit: record };
  }

  function getWhatsAppTemplates(params, ctx) {
    if (!params || !params.projectId) throw new AppError('BAD_REQUEST', 'Project id is required.');
    const project = Db.get('Projects', params.projectId);
    if (!project) throw new AppError('NOT_FOUND', 'Project not found: ' + params.projectId);

    const netMeters = (Db.all('NetMetering') || []).filter(nm => nm.projectId === project.id);
    const latestNM = netMeters.length > 0 ? netMeters[netMeters.length - 1] : {};

    const cleanPhone = String(project.phone || '').replace(/[^0-9]/g, '');
    const phone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;

    // Template 1: Site Feasibility & Capacity Report
    const tFeasibility = {
      title: 'Site Feasibility & Capacity Proposal',
      text: 'Dear ' + project.customerName + ', greetings from AKcelerateHQ Solar! We have completed the technical rooftop site survey for your property. Recommended capacity: ' + project.plantCapacityKw + ' kW (' + project.plantType + '). Shadow-free area: ' + project.roofAreaSqft + ' sq ft. Estimated generation: ' + Math.round(project.plantCapacityKw * 4.2 * 30) + ' units/month. Total Investment: Rs ' + project.totalCost.toLocaleString('en-IN') + ', Applicable Subsidy: Rs ' + project.subsidyAmount.toLocaleString('en-IN') + ', Net Investment: Rs ' + project.netCustomerCost.toLocaleString('en-IN') + '. Review your proposal today.'
    };

    // Template 2: DISCOM Net Metering Application Update
    const tNetMeter = {
      title: 'DISCOM Net Metering Update',
      text: 'Dear ' + project.customerName + ', update on your ' + project.plantCapacityKw + ' kW solar rooftop installation (' + project.id + '). Net Metering Application No: ' + (latestNM.applicationNumber || 'APP-PENDING') + ' submitted to ' + (latestNM.discomName || 'DISCOM') + ' for Consumer CA: ' + (latestNM.consumerNumber || 'NA') + '. Status: ' + (latestNM.feasibilityStatus || 'Applied') + '. We will notify you once joint site inspection is scheduled.'
    };

    // Template 3: Plant Commissioned & Grid Synchronized
    const tCommissioned = {
      title: 'Plant Commissioned & Grid Synchronization Notice',
      text: 'Congratulations ' + project.customerName + '! Your ' + project.plantCapacityKw + ' kW rooftop solar plant (' + project.id + ') is officially COMMISSIONED and synchronized with the grid. Bi-directional Net Meter Serial: ' + (latestNM.netMeterSerialNo || 'SYNCED') + '. Your solar system is now exporting green energy and slashing your electricity bills. Handover documentation and inverter monitoring app access sent to your email.'
    };

    // Template 4: AMC Maintenance Service Completion
    const tAMC = {
      title: 'AMC Maintenance Service Report',
      text: 'Dear ' + project.customerName + ', our certified solar technician has completed the scheduled preventive maintenance for your ' + project.plantCapacityKw + ' kW solar plant (' + project.id + '). Panels cleaned, inverter heatsink verified, and earthing pit resistance tested (< 5.0 Ohms). System operating at optimal performance. Thank you for choosing clean solar energy!'
    };

    return {
      phone,
      templates: {
        feasibility: { ...tFeasibility, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tFeasibility.text) },
        netMetering: { ...tNetMeter, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tNetMeter.text) },
        commissioned: { ...tCommissioned, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tCommissioned.text) },
        amcReport: { ...tAMC, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tAMC.text) }
      }
    };
  }

  function seedSampleData(params, ctx) {
    requireOwnerOrAdmin_();
    const today = todayStr_();

    // 1. Projects
    const sampleProjects = [
      {
        id: 'SLR-2026-001',
        customerName: 'Vikramaditya Singhania',
        phone: '+91 55500 00101',
        email: 'vikram.singhania@example.com',
        siteAddress: 'B-42, Gulmohar Enclave, Juhu, Mumbai',
        plantCapacityKw: 5.5,
        plantType: 'Residential Rooftop',
        roofAreaSqft: 550,
        sanctionLoadKw: 6.0,
        phase: 'Three Phase (415V)',
        totalCost: 310000,
        subsidyAmount: 78000,
        netCustomerCost: 232000,
        stage: 'Commissioned & Handed Over',
        createdDate: '2026-01-10'
      },
      {
        id: 'SLR-2026-002',
        customerName: 'Ananya Deshmukh',
        phone: '+91 55500 00102',
        email: 'ananya.deshmukh@example.org',
        siteAddress: 'Villa 14, Prestige Palms, Whitefield, Bangalore',
        plantCapacityKw: 10.0,
        plantType: 'Residential Rooftop',
        roofAreaSqft: 980,
        sanctionLoadKw: 12.0,
        phase: 'Three Phase (415V)',
        totalCost: 540000,
        subsidyAmount: 78000,
        netCustomerCost: 462000,
        stage: 'DISCOM Inspection & Meter Sync',
        createdDate: '2026-02-01'
      },
      {
        id: 'SLR-2026-003',
        customerName: 'Mahindra Logistics Warehousing Ltd',
        phone: '+91 55500 00103',
        email: 'facility.logistics@example.com',
        siteAddress: 'Plot 88, Chakan Industrial Phase II, Pune',
        plantCapacityKw: 100.0,
        plantType: 'Industrial Ground Mount',
        roofAreaSqft: 9500,
        sanctionLoadKw: 120.0,
        phase: 'Three Phase (415V)',
        totalCost: 4200000,
        subsidyAmount: 0,
        netCustomerCost: 4200000,
        stage: 'Structure & Module Installation',
        createdDate: '2026-02-15'
      },
      {
        id: 'SLR-2026-004',
        customerName: 'Kaveri Cotton Ginning Mills',
        phone: '+91 55500 00104',
        email: 'ginning.mills@example.org',
        siteAddress: 'Survey 104, Guntur Highway, Vijayawada',
        plantCapacityKw: 25.0,
        plantType: 'Commercial Rooftop',
        roofAreaSqft: 2400,
        sanctionLoadKw: 30.0,
        phase: 'Three Phase (415V)',
        totalCost: 1150000,
        subsidyAmount: 0,
        netCustomerCost: 1150000,
        stage: 'Net Metering Application',
        createdDate: '2026-03-01'
      }
    ];

    for (const p of sampleProjects) {
      Db.create('Projects', p);
    }

    // 2. Net Metering
    const sampleNetMeters = [
      {
        id: 'NM-001',
        projectId: 'SLR-2026-001',
        discomName: 'Tata Power Mumbai',
        consumerNumber: '900001234567',
        applicationNumber: 'TPM-SOL-2026-4412',
        feasibilityStatus: 'Net Meter Installed & Synchronized',
        netMeterSerialNo: 'LNT-BI-2026-9812',
        syncDate: '2026-02-15'
      },
      {
        id: 'NM-002',
        projectId: 'SLR-2026-002',
        discomName: 'BESCOM Bangalore',
        consumerNumber: 'BES-77889900',
        applicationNumber: 'BES-SR-2026-1099',
        feasibilityStatus: 'Joint Inspection Scheduled',
        netMeterSerialNo: '',
        syncDate: ''
      },
      {
        id: 'NM-003',
        projectId: 'SLR-2026-004',
        discomName: 'APCPDCL Andhra Pradesh',
        consumerNumber: 'VJA-COMM-5544',
        applicationNumber: 'AP-SOL-2026-3321',
        feasibilityStatus: 'Applied',
        netMeterSerialNo: '',
        syncDate: ''
      }
    ];

    for (const nm of sampleNetMeters) {
      Db.create('NetMetering', nm);
    }

    // 3. Equipment BOM
    const sampleEquipment = [
      {
        id: 'EQP-001',
        projectId: 'SLR-2026-001',
        category: 'Solar PV Modules',
        makeBrand: 'Waaree Energies',
        modelRating: '550W Bifacial Mono PERC',
        serialNumber: 'WAR-550-2026-881920',
        quantity: 10,
        warrantyYears: 25
      },
      {
        id: 'EQP-002',
        projectId: 'SLR-2026-001',
        category: 'Solar On-Grid Inverter',
        makeBrand: 'Sungrow Power',
        modelRating: '5kW 3-Phase On-Grid Inverter',
        serialNumber: 'SG5K-IN-2026-00129',
        quantity: 1,
        warrantyYears: 10
      },
      {
        id: 'EQP-003',
        projectId: 'SLR-2026-002',
        category: 'Solar PV Modules',
        makeBrand: 'Vikram Solar',
        modelRating: '545W Mono PERC Half-Cut',
        serialNumber: 'VIK-545-2026-119283',
        quantity: 18,
        warrantyYears: 25
      },
      {
        id: 'EQP-004',
        projectId: 'SLR-2026-002',
        category: 'Solar On-Grid Inverter',
        makeBrand: 'Growatt Solar',
        modelRating: '10kW 3-Phase Grid-Tied Inverter',
        serialNumber: 'GW-MOD10KTL-9912',
        quantity: 1,
        warrantyYears: 10
      }
    ];

    for (const eq of sampleEquipment) {
      Db.create('EquipmentBOM', eq);
    }

    // 4. AMC Contracts
    const sampleAMC = [
      {
        id: 'AMC-2026-001',
        projectId: 'SLR-2026-001',
        contractYears: 3,
        annualFee: 12000,
        cleaningFrequency: 'Quarterly',
        nextScheduledDate: '2026-05-15',
        contractStatus: 'Active'
      }
    ];

    for (const a of sampleAMC) {
      Db.create('AMCContracts', a);
    }

    // 5. Maintenance Visits
    const sampleVisits = [
      {
        id: 'VST-001',
        amcId: 'AMC-2026-001',
        projectId: 'SLR-2026-001',
        visitDate: '2026-02-20',
        technicianName: 'Sanjay Rawat (Certified Wireman)',
        taskType: 'Quarterly Panel Cleaning & Washing',
        earthingResistanceOhms: 2.1,
        unitsGeneratedMtdKwh: 680,
        observations: 'All 10 modules high-pressure jet washed. Inverter DC string voltage 380V DC, AC output stable.',
        status: 'Completed'
      }
    ];

    for (const v of sampleVisits) {
      Db.create('MaintenanceVisits', v);
    }

    return { ok: true, seeded: true };
  }

  return {
    getDashboard,
    listProjects,
    getProject,
    createProject,
    updateProjectStage,
    listNetMetering,
    createNetMetering,
    updateNetMeteringStatus,
    listEquipment,
    createEquipment,
    listAMC,
    createAMC,
    renewAMC,
    listMaintenance,
    createMaintenance,
    getWhatsAppTemplates,
    seedSampleData
  };
})();
`;

const setupAndRouter = `// ============================================================================
// Database Schemas, WebApp Router & Scheduled Digest
// ============================================================================

const SCHEMAS = {
  Projects: {
    sheet: 'Projects',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      customerName: { type: 'string', required: true },
      phone: { type: 'string', required: true },
      email: { type: 'string' },
      siteAddress: { type: 'string' },
      plantCapacityKw: { type: 'number', required: true },
      plantType: { type: 'string' },
      roofAreaSqft: { type: 'number' },
      sanctionLoadKw: { type: 'number' },
      phase: { type: 'string' },
      totalCost: { type: 'number' },
      subsidyAmount: { type: 'number' },
      netCustomerCost: { type: 'number' },
      stage: { type: 'string', required: true },
      createdDate: { type: 'string' }
    }
  },
  NetMetering: {
    sheet: 'NetMetering',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      projectId: { type: 'string', required: true },
      discomName: { type: 'string', required: true },
      consumerNumber: { type: 'string' },
      applicationNumber: { type: 'string' },
      feasibilityStatus: { type: 'string' },
      netMeterSerialNo: { type: 'string' },
      syncDate: { type: 'string' }
    }
  },
  EquipmentBOM: {
    sheet: 'EquipmentBOM',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      projectId: { type: 'string', required: true },
      category: { type: 'string', required: true },
      makeBrand: { type: 'string' },
      modelRating: { type: 'string' },
      serialNumber: { type: 'string', required: true },
      quantity: { type: 'number' },
      warrantyYears: { type: 'number' }
    }
  },
  AMCContracts: {
    sheet: 'AMCContracts',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      projectId: { type: 'string', required: true },
      contractYears: { type: 'number' },
      annualFee: { type: 'number' },
      cleaningFrequency: { type: 'string' },
      nextScheduledDate: { type: 'string' },
      contractStatus: { type: 'string' }
    }
  },
  MaintenanceVisits: {
    sheet: 'MaintenanceVisits',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      amcId: { type: 'string' },
      projectId: { type: 'string', required: true },
      visitDate: { type: 'string' },
      technicianName: { type: 'string' },
      taskType: { type: 'string' },
      earthingResistanceOhms: { type: 'number' },
      unitsGeneratedMtdKwh: { type: 'number' },
      observations: { type: 'string' },
      status: { type: 'string' }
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
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.getDashboard(p, ctx) },
  'projects.list': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.listProjects(p, ctx) },
  'projects.get': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.getProject(p, ctx) },
  'projects.create': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.createProject(p, ctx) },
  'projects.updateStage': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.updateProjectStage(p, ctx) },
  'netmetering.list': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.listNetMetering(p, ctx) },
  'netmetering.create': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.createNetMetering(p, ctx) },
  'netmetering.updateStatus': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.updateNetMeteringStatus(p, ctx) },
  'equipment.list': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.listEquipment(p, ctx) },
  'equipment.create': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.createEquipment(p, ctx) },
  'amc.list': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.listAMC(p, ctx) },
  'amc.create': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.createAMC(p, ctx) },
  'amc.renew': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.renewAMC(p, ctx) },
  'maintenance.list': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.listMaintenance(p, ctx) },
  'maintenance.create': { role: 'editor', handler: (p, ctx) => SolarInstallationModule.createMaintenance(p, ctx) },
  'whatsapp.getTemplates': { role: 'viewer', handler: (p, ctx) => SolarInstallationModule.getWhatsAppTemplates(p, ctx) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => SolarInstallationModule.seedSampleData(p, ctx) }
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
  return SolarInstallationModule.seedSampleData({}, ctx);
}

function solarDailyDigest_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    console.warn('Could not acquire lock for solar daily digest');
    return;
  }
  try {
    const digestEmail = getSetting_('DIGEST_EMAIL', '') || effectiveEmail_();
    if (!digestEmail) {
      console.log('No recipient email configured for solar daily digest');
      return;
    }

    const projects = Db.all('Projects') || [];
    const netMeters = Db.all('NetMetering') || [];
    const amcList = Db.all('AMCContracts') || [];

    const activeCount = projects.filter(p => p.stage !== 'Commissioned & Handed Over').length;
    const pendingInspections = netMeters.filter(nm => nm.feasibilityStatus === 'Joint Inspection Scheduled' || nm.feasibilityStatus === 'Work Completion Submitted').length;
    const activeAmcCount = amcList.filter(a => a.contractStatus === 'Active').length;

    const subject = '☀️ Solar Plant & Installation Operations Digest — ' + (new Date()).toLocaleDateString('en-IN');
    const body = 'Good Morning Team,\\n\\n' +
      'Here is your executive Solar EPC & O&M Operations Briefing:\\n\\n' +
      '• Active Solar Projects In Progress: ' + activeCount + '\\n' +
      '• Impending DISCOM Net Metering Inspections: ' + pendingInspections + '\\n' +
      '• Active Preventive Maintenance (AMC) Contracts: ' + activeAmcCount + '\\n\\n' +
      'Track all plant telemetry, serial warranties, and customer updates in your Solar Desk.\\n\\n' +
      'Best regards,\\n' + APP.NAME;

    MailApp.sendEmail(digestEmail, subject, body);
    console.log('Solar daily digest dispatched to: ' + digestEmail);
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

  content += '\n' + solarModule + '\n' + setupAndRouter;

  const targetFile = path.join(APP_ROOT, 'src/Code.gs');
  fs.writeFileSync(targetFile, content, 'utf8');
  console.log(`Successfully compiled ${targetFile} (${Math.round(content.length / 1024)} KB)`);
}

build();
