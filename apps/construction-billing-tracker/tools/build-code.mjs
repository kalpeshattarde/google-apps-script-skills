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

const configHeader = `/** AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker — consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker',
  MENU_LABEL: 'Civil Billing',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ Civil & Infrastructure Engineering',
    COLOR: '#d97706', // Construction Safety Amber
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

  STORAGE_PREFIX: 'CIVIL_'
});

const PAGES = {
  Index: { title: '', minRole: 'none' }
};

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getDatabase_() {
  return Db;
}

function getSecret_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function getSetting_(key, fallback) {
  try {
    const val = PropertiesService.getScriptProperties().getProperty(key);
    if (val !== null && val !== undefined) return val;
  } catch (e) {}
  return fallback !== undefined ? fallback : '';
}

function authMode_() {
  return 'domain';
}

function tz_() {
  return Session.getScriptTimeZone() || 'Asia/Kolkata';
}

function effectiveEmail_() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

function requireOwnerOrAdmin_() {
  const caller = Auth.email_();
  if (caller && caller === effectiveEmail_()) return;
  if (caller && Auth.roleFor(caller) === 'admin') return;
  throw new AppError('FORBIDDEN', 'Only the app owner or an admin can run this.');
}

function kitModules_() {
  return {
    accounts: true,
    api: true,
    auth: true,
    branding: true,
    db: true,
    log: true,
    messaging: true,
    notifications: true,
    people: true,
    settings: true,
    triggers: true,
    utils: true,
    validate: true,
    webapp: true
  };
}
`;

const constructionModule = `// ============================================================================
// MODULE: ConstructionModule.gs
// ============================================================================

const ConstructionModule = (() => {
  'use strict';

  function toDateString_(val) {
    if (!val) return '';
    if (typeof val === 'string') return val.slice(0, 10);
    if (val instanceof Date) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, '0');
      const d = String(val.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + d;
    }
    return '';
  }

  function todayStr_() {
    return toDateString_(new Date());
  }

  function nextSeq_(prefixKey, prefixStr, pad) {
    const prop = PropertiesService.getScriptProperties();
    const key = 'SEQ_' + prefixKey;
    let val = parseInt(prop.getProperty(key) || '0', 10) + 1;
    prop.setProperty(key, String(val));
    return prefixStr + String(val).padStart(pad || 3, '0');
  }

  function nextYearSeq_(prefixKey, prefixStr) {
    const year = new Date().getFullYear();
    const prop = PropertiesService.getScriptProperties();
    const key = 'SEQ_' + prefixKey + '_' + year;
    let val = parseInt(prop.getProperty(key) || '0', 10) + 1;
    prop.setProperty(key, String(val));
    return prefixStr + year + '-' + String(val).padStart(3, '0');
  }

  function getDashboard(params, ctx) {
    const contracts = Db.all('SiteContracts') || [];
    const mbList = Db.all('MeasurementBook') || [];
    const raBills = Db.all('RunningAccountBills') || [];
    const subs = Db.all('Subcontractors') || [];
    const logs = Db.all('SafetyQualityLogs') || [];

    let activeContractsCount = 0;
    let totalWorkOrderValue = 0;
    let totalGrossBilled = 0;
    let totalRetentionHeld = 0;
    let totalOutstandingBalance = 0;
    let unbilledApprovedMBQty = 0;

    for (const c of contracts) {
      if (c.stage !== 'Closed') {
        activeContractsCount++;
        totalWorkOrderValue += (Number(c.workOrderValue) || 0);
        totalGrossBilled += (Number(c.billedTotal) || 0);
        totalRetentionHeld += (Number(c.retentionHeldTotal) || 0);
        totalOutstandingBalance += (Number(c.balanceDue) || 0);
      }
    }

    let pendingMBCount = 0;
    for (const mb of mbList) {
      if (mb.verificationStatus === 'Approved for Billing' && !mb.raBillId) {
        unbilledApprovedMBQty += (Number(mb.calculatedQty) || 0);
      }
      if (mb.verificationStatus === 'Draft' || mb.verificationStatus === 'Checked by Consultant') {
        pendingMBCount++;
      }
    }

    let pendingRABillsCount = 0;
    for (const ra of raBills) {
      if (ra.status === 'Submitted') {
        pendingRABillsCount++;
      }
    }

    const upcomingContracts = contracts.slice().sort((a, b) => toDateString_(a.targetCompletionDate).localeCompare(toDateString_(b.targetCompletionDate))).slice(0, 8);
    const recentRABills = raBills.slice().reverse().slice(0, 8);
    const pendingMBEntries = mbList.filter(m => m.verificationStatus !== 'Approved for Billing' || !m.raBillId).slice(0, 8);

    return {
      kpis: {
        activeContractsCount,
        totalWorkOrderValue,
        totalGrossBilled,
        totalRetentionHeld,
        totalOutstandingBalance,
        unbilledApprovedMBQty: Math.round(unbilledApprovedMBQty * 100) / 100,
        pendingMBCount,
        pendingRABillsCount
      },
      upcomingContracts,
      recentRABills,
      pendingMBEntries
    };
  }

  function listContracts(params, ctx) {
    let all = Db.all('SiteContracts') || [];
    if (params && params.stage && params.stage !== 'all') {
      all = all.filter(c => c.stage === params.stage);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      all = all.filter(c => (c.projectName && c.projectName.toLowerCase().includes(q)) ||
                            (c.clientEmployer && c.clientEmployer.toLowerCase().includes(q)) ||
                            (c.workPackage && c.workPackage.toLowerCase().includes(q)) ||
                            (c.id && c.id.toLowerCase().includes(q)));
    }
    return { contracts: all };
  }

  function getContract(contractId, ctx) {
    if (!contractId) throw new AppError('VALIDATION_FAILED', 'Contract ID is required.');
    const contract = Db.get('SiteContracts', contractId);
    if (!contract) throw new AppError('NOT_FOUND', 'Contract not found: ' + contractId);

    const mb = (Db.all('MeasurementBook') || []).filter(m => m.contractId === contractId);
    const ra = (Db.all('RunningAccountBills') || []).filter(r => r.contractId === contractId);
    const subs = (Db.all('Subcontractors') || []).filter(s => s.contractId === contractId);
    const logs = (Db.all('SafetyQualityLogs') || []).filter(l => l.contractId === contractId);

    return { contract, mb, ra, subs, logs };
  }

  function createContract(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const projectName = String(data.projectName || '').trim();
    const clientEmployer = String(data.clientEmployer || '').trim();
    if (!projectName || !clientEmployer) {
      throw new AppError('VALIDATION_FAILED', 'Project Name and Client Employer are required.');
    }

    const id = nextYearSeq_('CNT', 'CNT-');
    const workOrderValue = Number(data.workOrderValue) || 0;
    const retentionPercent = Number(data.retentionPercent) >= 0 ? Number(data.retentionPercent) : 5;
    const advanceTotal = Number(data.advanceTotal) || 0;
    const dlpMonths = Number(data.dlpMonths) || 12;

    const record = {
      id,
      projectName,
      clientEmployer,
      clientPhone: data.clientPhone || '',
      clientEmail: data.clientEmail || '',
      workPackage: data.workPackage || 'Civil & RCC Structure',
      workOrderValue,
      retentionPercent,
      retentionHeldTotal: 0,
      advanceTotal,
      advanceRecoveredTotal: 0,
      billedTotal: 0,
      paidTotal: 0,
      balanceDue: 0,
      dlpMonths,
      workOrderDate: toDateString_(data.workOrderDate) || todayStr_(),
      targetCompletionDate: toDateString_(data.targetCompletionDate) || todayStr_(),
      actualCompletionDate: '',
      stage: 'Active',
      siteEngineer: data.siteEngineer || (ctx && ctx.email) || '',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('SiteContracts', record);
    Log.info('contract', 'Created site contract ' + id, { projectName, clientEmployer });
    return record;
  }

  function updateContractStage(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const contractId = data.contractId || data.id;
    const nextStage = data.nextStage || data.stage;
    if (!contractId || !nextStage) {
      throw new AppError('VALIDATION_FAILED', 'contractId and nextStage are required.');
    }
    const contract = Db.get('SiteContracts', contractId);
    if (!contract) throw new AppError('NOT_FOUND', 'Contract not found: ' + contractId);

    const validStages = ['Active', 'Work Completed', 'In DLP', 'Retention Released', 'Closed'];
    if (!validStages.includes(nextStage)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid stage: ' + nextStage);
    }

    if (nextStage === 'In DLP') {
      if (Number(contract.balanceDue) > 0) {
        throw new AppError('PAYMENT_REQUIRED', 'All interim RA bills must be fully paid before entering Defects Liability Period (DLP). Outstanding balance: ₹' + contract.balanceDue);
      }
      contract.actualCompletionDate = contract.actualCompletionDate || todayStr_();
    }

    if (nextStage === 'Retention Released') {
      if (contract.stage !== 'In DLP' && contract.stage !== 'Work Completed') {
        throw new AppError('VALIDATION_FAILED', 'Contract must be in Defects Liability Period before releasing retention money.');
      }
      contract.retentionHeldTotal = 0;
    }

    contract.stage = nextStage;
    contract.updatedAt = new Date().toISOString();
    Db.update('SiteContracts', contract.id, contract);
    Log.info('contract', 'Updated stage to ' + nextStage + ' for ' + contract.id);
    return contract;
  }

  function calculateMBQty_(unit, n, l, b, d) {
    const num = Number(n) || 1;
    const len = Number(l) || 0;
    const brd = Number(b) || 0;
    const dep = Number(d) || 0;

    const u = String(unit || '').toLowerCase().trim();
    if (u === 'cum') {
      return Math.round(num * len * brd * dep * 1000) / 1000;
    } else if (u === 'sqm') {
      return Math.round(num * len * brd * 100) / 100;
    } else if (u === 'rmt') {
      return Math.round(num * len * 100) / 100;
    } else {
      return len > 0 ? Math.round(num * len * 100) / 100 : num;
    }
  }

  function createMeasurementEntry(data, ctx) {
    if (!data || !data.contractId || !data.itemDescription) {
      throw new AppError('VALIDATION_FAILED', 'contractId and itemDescription are required.');
    }
    const contract = Db.get('SiteContracts', data.contractId);
    if (!contract) throw new AppError('NOT_FOUND', 'Contract not found: ' + data.contractId);

    const id = nextSeq_('MB', 'MB-', 3);
    const unit = data.unit || 'cum';
    const numUnits = Number(data.numUnits) || 1;
    const length = Number(data.length) || 0;
    const breadth = Number(data.breadth) || 0;
    const depth = Number(data.depth) || 0;

    const calculatedQty = calculateMBQty_(unit, numUnits, length, breadth, depth);
    const itemRate = Number(data.itemRate) || 0;
    const totalAmount = Math.round(calculatedQty * itemRate);

    const record = {
      id,
      contractId: data.contractId,
      boqItemCode: data.boqItemCode || '',
      itemDescription: data.itemDescription,
      locationGrid: data.locationGrid || '',
      unit,
      numUnits,
      length,
      breadth,
      depth,
      calculatedQty,
      itemRate,
      totalAmount,
      recordedDate: toDateString_(data.recordedDate) || todayStr_(),
      siteEngineer: data.siteEngineer || (ctx && ctx.email) || '',
      verificationStatus: 'Draft',
      raBillId: '',
      notes: data.notes || ''
    };

    Db.create('MeasurementBook', record);
    Log.info('mb', 'Recorded MB entry ' + id, { contractId: data.contractId, calculatedQty, totalAmount });
    return record;
  }

  function verifyMeasurementEntry(data, ctx) {
    if (!data || !data.id || !data.status) {
      throw new AppError('VALIDATION_FAILED', 'id and status required.');
    }
    const valid = ['Draft', 'Checked by Consultant', 'Approved for Billing'];
    if (!valid.includes(data.status)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid verification status: ' + data.status);
    }

    const mb = Db.get('MeasurementBook', data.id);
    if (!mb) throw new AppError('NOT_FOUND', 'MB entry not found: ' + data.id);

    mb.verificationStatus = data.status;
    if (data.notes) mb.notes = (mb.notes ? mb.notes + ' | ' : '') + data.notes;
    Db.update('MeasurementBook', mb.id, mb);
    Log.info('mb', 'Verified MB entry ' + mb.id + ' as ' + data.status);
    return mb;
  }

  function listMeasurementBook(params, ctx) {
    let all = Db.all('MeasurementBook') || [];
    if (params && params.contractId) {
      all = all.filter(m => m.contractId === params.contractId);
    }
    if (params && params.status) {
      all = all.filter(m => m.verificationStatus === params.status);
    }
    return { entries: all };
  }

  function listRABills(params, ctx) {
    let all = Db.all('RunningAccountBills') || [];
    if (params && params.contractId) {
      all = all.filter(r => r.contractId === params.contractId);
    }
    return { bills: all };
  }

  function generateRABill(data, ctx) {
    if (!data || !data.contractId) {
      throw new AppError('VALIDATION_FAILED', 'contractId is required.');
    }
    const contract = Db.get('SiteContracts', data.contractId);
    if (!contract) throw new AppError('NOT_FOUND', 'Contract not found: ' + data.contractId);

    const allMB = Db.all('MeasurementBook') || [];
    const unbilledMB = allMB.filter(m => m.contractId === data.contractId &&
                                         m.verificationStatus === 'Approved for Billing' &&
                                         !m.raBillId);

    if (unbilledMB.length === 0 && (!data.manualAmount || Number(data.manualAmount) <= 0)) {
      throw new AppError('VALIDATION_FAILED', 'No approved, unbilled Measurement Book entries found for this contract.');
    }

    let grossCurrentAmount = 0;
    unbilledMB.forEach(m => {
      grossCurrentAmount += (Number(m.totalAmount) || 0);
    });
    if (data.manualAmount && Number(data.manualAmount) > 0) {
      grossCurrentAmount = Number(data.manualAmount);
    }

    const previousBills = (Db.all('RunningAccountBills') || []).filter(r => r.contractId === data.contractId);
    let previousCumulativeGross = 0;
    previousBills.forEach(r => {
      previousCumulativeGross += (Number(r.grossCurrentAmount) || 0);
    });
    const cumulativeGrossAmount = previousCumulativeGross + grossCurrentAmount;

    const retentionRate = (Number(contract.retentionPercent) >= 0 ? Number(contract.retentionPercent) : 5) / 100;
    const retentionDeduction = Math.round(grossCurrentAmount * retentionRate);
    const advanceRecoveryDeduction = Number(data.advanceRecoveryDeduction) || 0;
    const tdsRate = 0.02;
    const tdsDeduction = Math.round(grossCurrentAmount * tdsRate);
    const netPayableAmount = Math.max(0, grossCurrentAmount - retentionDeduction - advanceRecoveryDeduction - tdsDeduction);

    const billNumber = 'RA Bill ' + String(previousBills.length + 1).padStart(2, '0');
    const id = nextYearSeq_('RA', 'RA-');

    const raRecord = {
      id,
      contractId: data.contractId,
      billNumber,
      billPeriod: data.billPeriod || todayStr_(),
      grossCurrentAmount,
      cumulativeGrossAmount,
      retentionDeduction,
      advanceRecoveryDeduction,
      tdsDeduction,
      netPayableAmount,
      billDate: todayStr_(),
      certificationDate: '',
      status: 'Submitted',
      amountPaid: 0,
      balanceDue: netPayableAmount,
      paymentReceiptRef: '',
      notes: data.notes || ''
    };

    Db.create('RunningAccountBills', raRecord);

    unbilledMB.forEach(m => {
      m.raBillId = id;
      Db.update('MeasurementBook', m.id, m);
    });

    contract.billedTotal = (Number(contract.billedTotal) || 0) + netPayableAmount;
    contract.retentionHeldTotal = (Number(contract.retentionHeldTotal) || 0) + retentionDeduction;
    contract.advanceRecoveredTotal = (Number(contract.advanceRecoveredTotal) || 0) + advanceRecoveryDeduction;
    contract.balanceDue = (Number(contract.balanceDue) || 0) + netPayableAmount;
    contract.updatedAt = new Date().toISOString();
    Db.update('SiteContracts', contract.id, contract);

    Log.info('ra', 'Generated ' + billNumber + ' (' + id + ') for ' + data.contractId, { grossCurrentAmount, netPayableAmount });
    return raRecord;
  }

  function certifyRABill(data, ctx) {
    if (!data || !data.id) throw new AppError('VALIDATION_FAILED', 'Bill ID required.');
    const bill = Db.get('RunningAccountBills', data.id);
    if (!bill) throw new AppError('NOT_FOUND', 'Bill not found: ' + data.id);

    bill.status = 'Certified by Consultant';
    bill.certificationDate = todayStr_();
    if (data.notes) bill.notes = (bill.notes ? bill.notes + ' | ' : '') + data.notes;
    Db.update('RunningAccountBills', bill.id, bill);

    Log.info('ra', 'Certified RA bill ' + bill.id);
    return bill;
  }

  function recordRAPayment(data, ctx) {
    if (!data || !data.id || !data.amount) {
      throw new AppError('VALIDATION_FAILED', 'Bill ID and payment amount required.');
    }
    const bill = Db.get('RunningAccountBills', data.id);
    if (!bill) throw new AppError('NOT_FOUND', 'Bill not found: ' + data.id);

    const amount = Number(data.amount);
    if (amount <= 0) throw new AppError('VALIDATION_FAILED', 'Amount must be positive.');

    bill.amountPaid = (Number(bill.amountPaid) || 0) + amount;
    bill.balanceDue = Math.max(0, (Number(bill.netPayableAmount) || 0) - bill.amountPaid);
    bill.paymentReceiptRef = data.paymentReceiptRef || ('NEFT-' + Date.now().toString().slice(-6));
    bill.status = bill.balanceDue <= 0 ? 'Fully Paid' : 'Partially Paid';

    Db.update('RunningAccountBills', bill.id, bill);

    const contract = Db.get('SiteContracts', bill.contractId);
    if (contract) {
      contract.paidTotal = (Number(contract.paidTotal) || 0) + amount;
      contract.balanceDue = Math.max(0, (Number(contract.billedTotal) || 0) - contract.paidTotal);
      contract.updatedAt = new Date().toISOString();
      Db.update('SiteContracts', contract.id, contract);
    }

    Log.info('ra', 'Recorded payment of ₹' + amount + ' for bill ' + bill.id);
    return bill;
  }

  function listSubcontractors(params, ctx) {
    let all = Db.all('Subcontractors') || [];
    if (params && params.contractId) {
      all = all.filter(s => s.contractId === params.contractId);
    }
    return { subcontractors: all };
  }

  function addSubcontractor(data, ctx) {
    if (!data || !data.agencyName || !data.tradeSpecialization) {
      throw new AppError('VALIDATION_FAILED', 'Agency Name and Trade Specialization required.');
    }
    const id = nextSeq_('SUB', 'SUB-', 3);
    const workCertifiedValue = Number(data.workCertifiedValue) || 0;
    const advancePaid = Number(data.advancePaid) || 0;
    const retentionHeld = Number(data.retentionHeld) || 0;
    const balancePayable = Math.max(0, workCertifiedValue - advancePaid - retentionHeld);

    const record = {
      id,
      agencyName: data.agencyName,
      tradeSpecialization: data.tradeSpecialization,
      contactPerson: data.contactPerson || '',
      phone: data.phone || '',
      contractId: data.contractId || '',
      dailyLabourCount: Number(data.dailyLabourCount) || 12,
      workCertifiedValue,
      advancePaid,
      retentionHeld,
      balancePayable,
      status: data.status || 'Active On Site'
    };

    Db.create('Subcontractors', record);
    Log.info('sub', 'Registered subcontractor ' + id, { agencyName: data.agencyName });
    return record;
  }

  function listSafetyQualityLogs(params, ctx) {
    let all = Db.all('SafetyQualityLogs') || [];
    if (params && params.contractId) {
      all = all.filter(l => l.contractId === params.contractId);
    }
    return { logs: all };
  }

  function createSafetyQualityLog(data, ctx) {
    if (!data || !data.contractId || !data.pourLocation) {
      throw new AppError('VALIDATION_FAILED', 'contractId and pourLocation required.');
    }
    const id = nextSeq_('LOG', 'LOG-', 3);
    const record = {
      id,
      contractId: data.contractId,
      logDate: toDateString_(data.logDate) || todayStr_(),
      pourLocation: data.pourLocation,
      cubeTestResults: data.cubeTestResults || '7-Day: 18.2 MPa | 28-Day: 28.5 MPa (Target M25)',
      slumpTestMm: Number(data.slumpTestMm) || 115,
      safetyObservation: data.safetyObservation || 'Toolbox Talk Conducted | 100% PPE Compliant',
      engineerInCharge: data.engineerInCharge || (ctx && ctx.email) || '',
      status: data.status || 'Passed / Safe'
    };

    Db.create('SafetyQualityLogs', record);
    Log.info('safety', 'Logged quality/safety record ' + id, { contractId: data.contractId, pourLocation: data.pourLocation });
    return record;
  }

  function releaseRetentionMoney(data, ctx) {
    if (!data || !data.contractId) throw new AppError('VALIDATION_FAILED', 'contractId required.');
    const contract = Db.get('SiteContracts', data.contractId);
    if (!contract) throw new AppError('NOT_FOUND', 'Contract not found: ' + data.contractId);

    const releasedAmount = Number(contract.retentionHeldTotal) || 0;
    contract.retentionHeldTotal = 0;
    contract.stage = 'Retention Released';
    contract.notes = (contract.notes ? contract.notes + ' | ' : '') + 'Retention released: ₹' + releasedAmount + ' on ' + todayStr_();
    contract.updatedAt = new Date().toISOString();
    Db.update('SiteContracts', contract.id, contract);

    Log.info('contract', 'Released retention money ₹' + releasedAmount + ' for contract ' + contract.id);
    return { ok: true, releasedAmount, contract };
  }

  function getWhatsAppTemplates(contractId) {
    const contract = contractId ? Db.get('SiteContracts', contractId) : null;
    const projName = contract ? contract.projectName : 'Skyline Towers';
    const clientName = contract ? contract.clientEmployer : 'Site Consultant';
    const phone = contract && contract.clientPhone ? contract.clientPhone.replace(/[^0-9]/g, '') : '919876543210';
    const retHeld = contract ? contract.retentionHeldTotal : 150000;

    return {
      mbJointCheck: {
        title: '1. MB Joint Measurement Sign-off Request',
        phone,
        text: 'Namaste ' + clientName + ' ji, joint site measurements for ' + projName + ' have been recorded in the digital Measurement Book. Kindly review and approve the entries so we can compile the fortnightly RA Bill. Thank you.'
      },
      raSubmission: {
        title: '2. RA Bill Submission & IPC Notice',
        phone,
        text: 'Namaste ' + clientName + ' ji, Running Account Bill for ' + projName + ' has been submitted with detailed MB abstracts. Gross amount certified: ₹' + (contract ? contract.billedTotal : 850000) + '. Kindly issue the Interim Payment Certificate (IPC). Regards, AKcelerateHQ Civil.'
      },
      subcontractorAdvice: {
        title: '3. Subcontractor Wage & Measurement Voucher',
        phone,
        text: 'Site Notice: Fortnightly work measurement verification for trade teams at ' + projName + ' is completed. Certified labor billing statement generated. Advance deductions and balance payouts processed.'
      },
      dlpRetentionClaim: {
        title: '4. DLP Completion & Retention Money Release Claim',
        phone,
        text: 'Dear ' + clientName + ' team, the 12-month Defects Liability Period (DLP) for ' + projName + ' has concluded without pending defect notices. We request the immediate release of retained money amounting to ₹' + retHeld + '. Thank you.'
      }
    };
  }

  function seedSampleData(ctx) {
    setupDatabase_(ctx);

    const c1 = {
      id: 'CNT-2026-001',
      projectName: 'Skyline Commercial Pinnacle - Tower A',
      clientEmployer: 'Lodha Crown Developers Ltd.',
      clientPhone: '+919820011223',
      clientEmail: 'billing@lodhacrown.com',
      workPackage: 'Civil & RCC Structure',
      workOrderValue: 45000000,
      retentionPercent: 5,
      retentionHeldTotal: 325000,
      advanceTotal: 4500000,
      advanceRecoveredTotal: 1500000,
      billedTotal: 6500000,
      paidTotal: 5200000,
      balanceDue: 1300000,
      dlpMonths: 12,
      workOrderDate: '2026-03-01',
      targetCompletionDate: '2027-02-28',
      actualCompletionDate: '',
      stage: 'Active',
      siteEngineer: 'Er. Rajesh Kulkarni',
      notes: 'G+24 Commercial Tower, RMC Grade M35/M40',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const c2 = {
      id: 'CNT-2026-002',
      projectName: 'Metro Rail Corridor Elevated Viaduct - Pkg 4',
      clientEmployer: 'MMRDA Infrastructure Corp',
      clientPhone: '+919819988776',
      clientEmail: 'civil@mmrdaprojects.gov.in',
      workPackage: 'Pier & Girder Structural Civil Works',
      workOrderValue: 120000000,
      retentionPercent: 5,
      retentionHeldTotal: 900000,
      advanceTotal: 12000000,
      advanceRecoveredTotal: 4000000,
      billedTotal: 18000000,
      paidTotal: 18000000,
      balanceDue: 0,
      dlpMonths: 24,
      workOrderDate: '2025-10-15',
      targetCompletionDate: '2026-11-30',
      actualCompletionDate: '',
      stage: 'Work Completed',
      siteEngineer: 'Er. Vikram Deshmukh',
      notes: 'Pier Caps & Pre-cast U-Girder erection',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const c3 = {
      id: 'CNT-2026-003',
      projectName: 'Green Meadows Luxury Villas - Sector 18',
      clientEmployer: 'Godrej Palm Estates',
      clientPhone: '+919833344556',
      clientEmail: 'contracts@godrejpalm.com',
      workPackage: 'Brickwork, Plaster & Waterproofing',
      workOrderValue: 18500000,
      retentionPercent: 5,
      retentionHeldTotal: 925000,
      advanceTotal: 1850000,
      advanceRecoveredTotal: 1850000,
      billedTotal: 18500000,
      paidTotal: 18500000,
      balanceDue: 0,
      dlpMonths: 12,
      workOrderDate: '2025-06-01',
      targetCompletionDate: '2026-05-31',
      actualCompletionDate: '2026-05-28',
      stage: 'In DLP',
      siteEngineer: 'Er. Amit Sharma',
      notes: 'DLP expiring May 2027. Retention release alert armed.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('SiteContracts', c1);
    Db.create('SiteContracts', c2);
    Db.create('SiteContracts', c3);

    const mb1 = {
      id: 'MB-001',
      contractId: 'CNT-2026-001',
      boqItemCode: 'BOQ-RCC-02',
      itemDescription: 'M35 Grade RMC in Columns & Shear Walls',
      locationGrid: 'Tower A - 12th Floor Grid B2-E5',
      unit: 'cum',
      numUnits: 16,
      length: 0.6,
      breadth: 0.75,
      depth: 3.2,
      calculatedQty: 23.04,
      itemRate: 7500,
      totalAmount: 172800,
      recordedDate: '2026-11-05',
      siteEngineer: 'Er. Rajesh Kulkarni',
      verificationStatus: 'Approved for Billing',
      raBillId: 'RA-2026-001',
      notes: 'Slump test passed at 125mm'
    };
    const mb2 = {
      id: 'MB-002',
      contractId: 'CNT-2026-001',
      boqItemCode: 'BOQ-STL-01',
      itemDescription: 'Fe550D TMT Reinforcement Cutting & Bending',
      locationGrid: 'Tower A - 12th Floor Slab Beam Cage',
      unit: 'mt',
      numUnits: 1,
      length: 14.85,
      breadth: 0,
      depth: 0,
      calculatedQty: 14.85,
      itemRate: 68000,
      totalAmount: 1009800,
      recordedDate: '2026-11-08',
      siteEngineer: 'Er. Rajesh Kulkarni',
      verificationStatus: 'Approved for Billing',
      raBillId: 'RA-2026-001',
      notes: 'Mill test certificates verified'
    };
    const mb3 = {
      id: 'MB-003',
      contractId: 'CNT-2026-001',
      boqItemCode: 'BOQ-SHT-05',
      itemDescription: 'Mivan Aluminium Formwork Shuttering',
      locationGrid: 'Tower A - 13th Floor External Perimeter',
      unit: 'sqm',
      numUnits: 4,
      length: 28.5,
      breadth: 3.2,
      depth: 0,
      calculatedQty: 364.8,
      itemRate: 450,
      totalAmount: 164160,
      recordedDate: '2026-11-12',
      siteEngineer: 'Er. Rajesh Kulkarni',
      verificationStatus: 'Checked by Consultant',
      raBillId: '',
      notes: 'Consultant verification in progress'
    };

    Db.create('MeasurementBook', mb1);
    Db.create('MeasurementBook', mb2);
    Db.create('MeasurementBook', mb3);

    const ra1 = {
      id: 'RA-2026-001',
      contractId: 'CNT-2026-001',
      billNumber: 'RA Bill 01',
      billPeriod: '01 Nov 2026 - 10 Nov 2026',
      grossCurrentAmount: 1182600,
      cumulativeGrossAmount: 1182600,
      retentionDeduction: 59130,
      advanceRecoveryDeduction: 118260,
      tdsDeduction: 23652,
      netPayableAmount: 981558,
      billDate: '2026-11-10',
      certificationDate: '2026-11-12',
      status: 'Certified by Consultant',
      amountPaid: 0,
      balanceDue: 981558,
      paymentReceiptRef: '',
      notes: 'IPC issued by Lodha project head'
    };

    Db.create('RunningAccountBills', ra1);

    const s1 = {
      id: 'SUB-001',
      agencyName: 'Shree Ganesh Structural Barbenders',
      tradeSpecialization: 'Bar Bending & Steel Cage Fabrication',
      contactPerson: 'Suresh Patil',
      phone: '+919822334455',
      contractId: 'CNT-2026-001',
      dailyLabourCount: 28,
      workCertifiedValue: 480000,
      advancePaid: 350000,
      retentionHeld: 24000,
      balancePayable: 106000,
      status: 'Active On Site'
    };
    const s2 = {
      id: 'SUB-002',
      agencyName: 'Jai Malhar Formwork & Scaffolding Contractors',
      tradeSpecialization: 'Mivan Formwork & Staging Erection',
      contactPerson: 'Kailash Jadhav',
      phone: '+919811223344',
      contractId: 'CNT-2026-001',
      dailyLabourCount: 34,
      workCertifiedValue: 620000,
      advancePaid: 450000,
      retentionHeld: 31000,
      balancePayable: 139000,
      status: 'Active On Site'
    };

    Db.create('Subcontractors', s1);
    Db.create('Subcontractors', s2);

    const l1 = {
      id: 'LOG-001',
      contractId: 'CNT-2026-001',
      logDate: '2026-11-06',
      pourLocation: 'Tower A - 12th Floor Slab Pour Batch 3',
      cubeTestResults: '7-Day: 24.8 MPa (Target 23 MPa) | 28-Day: Pending',
      slumpTestMm: 125,
      safetyObservation: 'Toolbox Talk Conducted | Safety nets and edge protection verified',
      engineerInCharge: 'Er. Rajesh Kulkarni',
      status: 'Passed / Safe'
    };

    Db.create('SafetyQualityLogs', l1);

    Log.info('seed', 'Seeded sample construction civil engineering data');
    return { ok: true, contracts: 3, mb: 3, ra: 1, subs: 2, logs: 1 };
  }

  function civilDailyDigest_() {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return;
    try {
      const leaseKey = 'LEASE_CIVIL_DIGEST';
      const today = todayStr_();
      const lastRun = PropertiesService.getScriptProperties().getProperty(leaseKey);
      if (lastRun === today) return;

      const contracts = Db.all('SiteContracts') || [];
      const raBills = Db.all('RunningAccountBills') || [];
      const mbList = Db.all('MeasurementBook') || [];

      let activeCount = 0;
      let totalDue = 0;
      let dlpAlertCount = 0;

      for (const c of contracts) {
        if (c.stage === 'Active') activeCount++;
        if (c.stage === 'In DLP') dlpAlertCount++;
        totalDue += (Number(c.balanceDue) || 0);
      }

      const pendingMB = mbList.filter(m => m.verificationStatus !== 'Approved for Billing').length;
      const uncertifiedRA = raBills.filter(r => r.status === 'Submitted').length;

      const recipient = effectiveEmail_();
      if (recipient) {
        const body = [
          'Good morning,',
          '',
          'AKcelerateHQ Civil Operations Digest for ' + today + ':',
          '- Active Construction Contracts: ' + activeCount,
          '- Contracts in Defects Liability (DLP): ' + dlpAlertCount,
          '- Total Certified Balance Due: ₹' + totalDue.toLocaleString('en-IN'),
          '- MB Measurements Pending Consultant Verification: ' + pendingMB,
          '- RA Bills Awaiting Consultant Certification: ' + uncertifiedRA,
          '',
          'Have a safe and productive day on site.'
        ].join('\\n');

        MailApp.sendEmail(recipient, '[AKcelerateHQ Civil] Daily Site Briefing — ' + today, body);
      }
      PropertiesService.getScriptProperties().setProperty(leaseKey, today);
    } finally {
      lock.releaseLock();
    }
  }

  return {
    getDashboard,
    listContracts,
    getContract,
    createContract,
    updateContractStage,
    listMeasurementBook,
    createMeasurementEntry,
    verifyMeasurementEntry,
    listRABills,
    generateRABill,
    certifyRABill,
    recordRAPayment,
    listSubcontractors,
    addSubcontractor,
    listSafetyQualityLogs,
    createSafetyQualityLog,
    releaseRetentionMoney,
    getWhatsAppTemplates,
    seedSampleData,
    civilDailyDigest_
  };
})();
`;

const schemas = `// ============================================================================
// MODULE: Schemas.gs
// ============================================================================

const SCHEMAS = {
  SiteContracts: {
    sheet: 'SiteContracts',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      projectName: { type: 'string', required: true },
      clientEmployer: { type: 'string', required: true },
      clientPhone: { type: 'phone' },
      clientEmail: { type: 'email' },
      workPackage: { type: 'string', required: true },
      workOrderValue: { type: 'number', required: true },
      retentionPercent: { type: 'number', required: true },
      retentionHeldTotal: { type: 'number', required: true },
      advanceTotal: { type: 'number', required: true },
      advanceRecoveredTotal: { type: 'number', required: true },
      billedTotal: { type: 'number', required: true },
      paidTotal: { type: 'number', required: true },
      balanceDue: { type: 'number', required: true },
      dlpMonths: { type: 'number', required: true },
      workOrderDate: { type: 'date', required: true },
      targetCompletionDate: { type: 'date', required: true },
      actualCompletionDate: { type: 'date' },
      stage: { type: 'string', required: true },
      siteEngineer: { type: 'string' },
      notes: { type: 'string' },
      createdAt: { type: 'datetime' },
      updatedAt: { type: 'datetime' }
    }
  },
  MeasurementBook: {
    sheet: 'MeasurementBook',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      contractId: { type: 'string', required: true },
      boqItemCode: { type: 'string' },
      itemDescription: { type: 'string', required: true },
      locationGrid: { type: 'string' },
      unit: { type: 'string', required: true },
      numUnits: { type: 'number', required: true },
      length: { type: 'number', required: true },
      breadth: { type: 'number', required: true },
      depth: { type: 'number', required: true },
      calculatedQty: { type: 'number', required: true },
      itemRate: { type: 'number', required: true },
      totalAmount: { type: 'number', required: true },
      recordedDate: { type: 'date', required: true },
      siteEngineer: { type: 'string' },
      verificationStatus: { type: 'string', required: true },
      raBillId: { type: 'string' },
      notes: { type: 'string' }
    }
  },
  RunningAccountBills: {
    sheet: 'RunningAccountBills',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      contractId: { type: 'string', required: true },
      billNumber: { type: 'string', required: true },
      billPeriod: { type: 'string', required: true },
      grossCurrentAmount: { type: 'number', required: true },
      cumulativeGrossAmount: { type: 'number', required: true },
      retentionDeduction: { type: 'number', required: true },
      advanceRecoveryDeduction: { type: 'number', required: true },
      tdsDeduction: { type: 'number', required: true },
      netPayableAmount: { type: 'number', required: true },
      billDate: { type: 'date', required: true },
      certificationDate: { type: 'date' },
      status: { type: 'string', required: true },
      amountPaid: { type: 'number', required: true },
      balanceDue: { type: 'number', required: true },
      paymentReceiptRef: { type: 'string' },
      notes: { type: 'string' }
    }
  },
  Subcontractors: {
    sheet: 'Subcontractors',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      agencyName: { type: 'string', required: true },
      tradeSpecialization: { type: 'string', required: true },
      contactPerson: { type: 'string' },
      phone: { type: 'phone' },
      contractId: { type: 'string' },
      dailyLabourCount: { type: 'number' },
      workCertifiedValue: { type: 'number', required: true },
      advancePaid: { type: 'number', required: true },
      retentionHeld: { type: 'number', required: true },
      balancePayable: { type: 'number', required: true },
      status: { type: 'string', required: true }
    }
  },
  SafetyQualityLogs: {
    sheet: 'SafetyQualityLogs',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      contractId: { type: 'string', required: true },
      logDate: { type: 'date', required: true },
      pourLocation: { type: 'string', required: true },
      cubeTestResults: { type: 'string' },
      slumpTestMm: { type: 'number' },
      safetyObservation: { type: 'string' },
      engineerInCharge: { type: 'string' },
      status: { type: 'string', required: true }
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
  }
};
`;

const appRoutes = `// ============================================================================
// MODULE: AppRoutes.gs
// ============================================================================

const APP_ROUTES = {
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => ConstructionModule.getDashboard(p, ctx) },
  'contracts.list': { role: 'viewer', handler: (p, ctx) => ConstructionModule.listContracts(p, ctx) },
  'contracts.get': { role: 'viewer', handler: (p, ctx) => ConstructionModule.getContract(p && (p.id || p.contractId), ctx) },
  'contracts.create': { role: 'editor', handler: (p, ctx) => ConstructionModule.createContract(p, ctx) },
  'contracts.updateStage': { role: 'editor', handler: (p, ctx) => ConstructionModule.updateContractStage(p, ctx) },
  'mb.list': { role: 'viewer', handler: (p, ctx) => ConstructionModule.listMeasurementBook(p, ctx) },
  'mb.create': { role: 'editor', handler: (p, ctx) => ConstructionModule.createMeasurementEntry(p, ctx) },
  'mb.verify': { role: 'editor', handler: (p, ctx) => ConstructionModule.verifyMeasurementEntry(p, ctx) },
  'ra.list': { role: 'viewer', handler: (p, ctx) => ConstructionModule.listRABills(p, ctx) },
  'ra.generate': { role: 'editor', handler: (p, ctx) => ConstructionModule.generateRABill(p, ctx) },
  'ra.certify': { role: 'editor', handler: (p, ctx) => ConstructionModule.certifyRABill(p, ctx) },
  'ra.recordPayment': { role: 'editor', handler: (p, ctx) => ConstructionModule.recordRAPayment(p, ctx) },
  'subcontractors.list': { role: 'viewer', handler: (p, ctx) => ConstructionModule.listSubcontractors(p, ctx) },
  'subcontractors.add': { role: 'editor', handler: (p, ctx) => ConstructionModule.addSubcontractor(p, ctx) },
  'safety.list': { role: 'viewer', handler: (p, ctx) => ConstructionModule.listSafetyQualityLogs(p, ctx) },
  'safety.log': { role: 'editor', handler: (p, ctx) => ConstructionModule.createSafetyQualityLog(p, ctx) },
  'retention.release': { role: 'editor', handler: (p, ctx) => ConstructionModule.releaseRetentionMoney(p, ctx) },
  'whatsapp.templates': { role: 'viewer', handler: (p, ctx) => ConstructionModule.getWhatsAppTemplates(p && (p.id || p.contractId)) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => ConstructionModule.seedSampleData(ctx) }
};
`;

const setupFooter = `// ============================================================================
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
  return seedSampleData_(ctx || { email: effectiveEmail_(), role: 'admin' });
}

function seedSampleData_(ctx) {
  setupDatabase_(ctx);
  return ConstructionModule.seedSampleData(ctx);
}

function installTriggers() {
  requireOwnerOrAdmin_();
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() === 'civilDailyDigest_') {
      ScriptApp.deleteTrigger(t);
    }
  }
  ScriptApp.newTrigger('civilDailyDigest_')
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .create();
  return { ok: true, trigger: 'civilDailyDigest_' };
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(APP.MENU_LABEL)
    .addItem('Open Civil Billing App', 'openWebApp_')
    .addSeparator()
    .addItem('Initialize Database', 'setupDatabase')
    .addItem('Seed Sample Construction Data', 'seedSampleData')
    .addItem('Install 8 AM Site Digest', 'installTriggers')
    .addToUi();
}

function openWebApp_() {
  const url = ScriptApp.getService().getUrl();
  if (!url) {
    SpreadsheetApp.getUi().alert('Web app is not deployed yet. Deploy via Deploy > New deployment.');
    return;
  }
  const html = '<script>window.open(' + JSON.stringify(url) + ', "_blank");google.script.host.close();</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(300).setHeight(100), 'Opening...');
}

function civilDailyDigest_() {
  ConstructionModule.civilDailyDigest_();
}
`;

// Assemble Code.gs
let out = configHeader + '\n';
for (const file of CORE_MODULES) {
  const full = path.join(SHARED_CORE, file);
  const content = fs.readFileSync(full, 'utf8');
  out += `// ============================================================================\n// MODULE: ${file}\n// ============================================================================\n\n` + content + '\n\n';
}
out += constructionModule + '\n\n' + schemas + '\n\n' + appRoutes + '\n\n' + setupFooter;

const targetFile = path.join(APP_ROOT, 'src/Code.gs');
fs.writeFileSync(targetFile, out, 'utf8');
console.log('Successfully generated', targetFile, `(${Math.round(out.length / 1024)} KB)`);
