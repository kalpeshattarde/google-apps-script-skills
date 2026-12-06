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

const configHeader = `/** AKcelerateHQ Rental Property & Tenant Lease Manager — consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Rental Property & Tenant Lease Manager',
  MENU_LABEL: 'Property Desk',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ Real Estate & Property Advisory',
    COLOR: '#059669', // Emerald & Forest Green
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

  STORAGE_PREFIX: 'LEASE_',

  SETTINGS: Object.freeze({
    DIGEST_EMAIL: '',
    LATE_FEE_PER_DAY: '100',
    DEFAULT_ESCALATION_PERCENT: '5',
    STANDARD_SECURITY_DEPOSIT_MONTHS: '2',
    UPI_PAYMENT_VPA: 'rentals@akceleratehq',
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

const leaseModule = `// ============================================================================
// MODULE: TenantLeaseModule.gs
// ============================================================================

const TenantLeaseModule = (() => {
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

  function daysBetween_(date1Str, date2Str) {
    if (!date1Str || !date2Str) return 0;
    const d1 = new Date(date1Str);
    const d2 = new Date(date2Str);
    const diffMs = d2.getTime() - d1.getTime();
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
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
    const properties = Db.all('Properties') || [];
    const leases = Db.all('Leases') || [];
    const rentRoll = Db.all('RentRoll') || [];
    const tickets = Db.all('MaintenanceRequests') || [];
    const today = todayStr_();

    const totalUnitsCount = properties.length;
    let occupiedUnitsCount = 0;
    for (const p of properties) {
      if (p.status === 'Occupied') occupiedUnitsCount++;
    }
    const occupancyPercent = totalUnitsCount > 0 ? Math.round((occupiedUnitsCount / totalUnitsCount) * 100) : 0;

    let monthlyRentRollDue = 0;
    let expiring60DaysCount = 0;
    for (const l of leases) {
      if (l.stage === 'Active In-Force' || l.stage === 'Expiring Soon') {
        monthlyRentRollDue += ((Number(l.monthlyRent) || 0) + (Number(l.maintenanceDue) || 0));
      }
      const daysLeft = daysBetween_(today, toDateString_(l.leaseEndDate));
      if (daysLeft >= 0 && daysLeft <= 60 && l.stage !== 'Terminated' && l.stage !== 'Renewed') {
        expiring60DaysCount++;
      }
    }

    const currentMonth = today.slice(0, 7); // YYYY-MM
    let mtdRentCollected = 0;
    let overdueRentBalance = 0;

    for (const r of rentRoll) {
      if (r.billingMonth === currentMonth) {
        mtdRentCollected += (Number(r.paidAmount) || 0);
      }
      if (r.status === 'Overdue' || (r.dueDate && r.dueDate < today && (Number(r.balanceDue) || 0) > 0)) {
        overdueRentBalance += (Number(r.balanceDue) || 0);
      }
    }

    let openMaintenanceCount = 0;
    for (const t of tickets) {
      if (t.status !== 'Resolved') openMaintenanceCount++;
    }

    const upcomingExpirations = leases.filter(l => {
      const days = daysBetween_(today, toDateString_(l.leaseEndDate));
      return days >= 0 && days <= 60 && l.stage !== 'Renewed' && l.stage !== 'Terminated';
    }).sort((a, b) => toDateString_(a.leaseEndDate).localeCompare(toDateString_(b.leaseEndDate))).slice(0, 8);

    const recentRentDues = rentRoll.slice().reverse().slice(0, 8);
    const recentTickets = tickets.slice().reverse().slice(0, 8);

    return {
      kpis: {
        totalUnitsCount,
        occupiedUnitsCount,
        occupancyPercent,
        monthlyRentRollDue,
        mtdRentCollected,
        overdueRentBalance,
        expiring60DaysCount,
        openMaintenanceCount
      },
      upcomingExpirations,
      recentRentDues,
      recentTickets
    };
  }

  function listProperties(params, ctx) {
    let all = Db.all('Properties') || [];
    if (params && params.propertyType && params.propertyType !== 'all') {
      all = all.filter(p => p.propertyType === params.propertyType);
    }
    if (params && params.status && params.status !== 'all') {
      all = all.filter(p => p.status === params.status);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      all = all.filter(p => (p.propertyName && p.propertyName.toLowerCase().includes(q)) ||
                            (p.unitNumber && p.unitNumber.toLowerCase().includes(q)) ||
                            (p.address && p.address.toLowerCase().includes(q)) ||
                            (p.ownerLandlord && p.ownerLandlord.toLowerCase().includes(q)));
    }
    return { properties: all };
  }

  function createProperty(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const propertyName = String(data.propertyName || '').trim();
    const unitNumber = String(data.unitNumber || '').trim();
    if (!propertyName || !unitNumber) {
      throw new AppError('VALIDATION_FAILED', 'Property Name and Unit Number are required.');
    }

    const id = nextSeq_('PROP', 'PROP-', 3);
    const monthlyRent = Number(data.monthlyRent) || 0;
    const maintenanceCharge = Number(data.maintenanceCharge) || 0;
    const securityDeposit = Number(data.securityDeposit) || (monthlyRent * 2);

    const record = {
      id,
      propertyName,
      unitNumber,
      propertyType: data.propertyType || 'Residential Apartment',
      address: data.address || '',
      ownerLandlord: data.ownerLandlord || 'Owner / Self',
      ownerPhone: data.ownerPhone || '',
      monthlyRent,
      maintenanceCharge,
      securityDeposit,
      furnishingStatus: data.furnishingStatus || 'Semi-Furnished',
      status: data.status || 'Vacant',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('Properties', record);
    Log.info('property', 'Created property unit ' + id + ' (' + propertyName + ' ' + unitNumber + ')');
    return record;
  }

  function updatePropertyStatus(data, ctx) {
    if (!data || !data.propertyId || !data.status) {
      throw new AppError('VALIDATION_FAILED', 'propertyId and status required.');
    }
    const prop = Db.get('Properties', data.propertyId);
    if (!prop) throw new AppError('NOT_FOUND', 'Property not found: ' + data.propertyId);

    const valid = ['Vacant', 'Occupied', 'Under Maintenance', 'Notice Period'];
    if (!valid.includes(data.status)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid property status: ' + data.status);
    }

    prop.status = data.status;
    prop.updatedAt = new Date().toISOString();
    Db.update('Properties', prop.id, prop);
    return prop;
  }

  function listLeases(params, ctx) {
    let all = Db.all('Leases') || [];
    if (params && params.stage && params.stage !== 'all') {
      all = all.filter(l => l.stage === params.stage);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      all = all.filter(l => (l.tenantName && l.tenantName.toLowerCase().includes(q)) ||
                            (l.propertyName && l.propertyName.toLowerCase().includes(q)) ||
                            (l.id && l.id.toLowerCase().includes(q)) ||
                            (l.tenantPhone && l.tenantPhone.includes(q)));
    }
    return { leases: all };
  }

  function getLease(leaseId, ctx) {
    if (!leaseId) throw new AppError('VALIDATION_FAILED', 'Lease ID required.');
    const lease = Db.get('Leases', leaseId);
    if (!lease) throw new AppError('NOT_FOUND', 'Lease not found: ' + leaseId);
    const rentRecords = (Db.all('RentRoll') || []).filter(r => r.leaseId === leaseId);
    const deposits = (Db.all('Deposits') || []).filter(d => d.leaseId === leaseId);
    const tickets = (Db.all('MaintenanceRequests') || []).filter(t => t.propertyId === lease.propertyId);
    return { lease, rentRecords, deposits, tickets };
  }

  function createLease(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const propertyId = data.propertyId;
    const tenantName = String(data.tenantName || '').trim();
    if (!propertyId || !tenantName) {
      throw new AppError('VALIDATION_FAILED', 'Property ID and Tenant Name are required.');
    }

    const prop = Db.get('Properties', propertyId);
    if (!prop) throw new AppError('NOT_FOUND', 'Property not found: ' + propertyId);

    const id = nextYearSeq_('LSE', 'LSE-');
    const monthlyRent = Number(data.monthlyRent) || prop.monthlyRent || 0;
    const maintenanceDue = Number(data.maintenanceDue) || prop.maintenanceCharge || 0;
    const depositHeld = Number(data.securityDepositHeld) || (monthlyRent * 2);

    const startDate = toDateString_(data.leaseStartDate) || todayStr_();
    let endDate = toDateString_(data.leaseEndDate);
    if (!endDate) {
      const d = new Date(startDate);
      d.setMonth(d.getMonth() + 11); // Standard 11-month lease
      endDate = toDateString_(d);
    }

    const record = {
      id,
      propertyId,
      propertyName: prop.propertyName + ' - ' + prop.unitNumber,
      tenantName,
      tenantPhone: data.tenantPhone || '',
      tenantEmail: data.tenantEmail || '',
      tenantPanAadhaar: data.tenantPanAadhaar || '',
      leaseStartDate: startDate,
      leaseEndDate: endDate,
      lockInMonths: Number(data.lockInMonths) || 6,
      monthlyRent,
      maintenanceDue,
      securityDepositHeld: depositHeld,
      escalationPercent: Number(data.escalationPercent) || 5,
      rentDueDay: Number(data.rentDueDay) || 5,
      leaseDocUrl: data.leaseDocUrl || '',
      stage: 'Active In-Force',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('Leases', record);

    // Auto mark property as Occupied
    prop.status = 'Occupied';
    prop.updatedAt = new Date().toISOString();
    Db.update('Properties', prop.id, prop);

    // Auto create deposit escrow record
    const depId = nextSeq_('DEP', 'DEP-', 3);
    const depRecord = {
      id: depId,
      leaseId: id,
      propertyId,
      tenantName,
      totalDepositReceived: depositHeld,
      deductionDamages: 0,
      deductionUnpaidRent: 0,
      netRefundable: depositHeld,
      refundDate: '',
      refundRef: '',
      status: 'Held in Escrow',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    Db.create('Deposits', depRecord);

    Log.info('lease', 'Executed lease agreement ' + id + ' for ' + tenantName + ' at ' + record.propertyName);
    return record;
  }

  function updateLeaseStage(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const leaseId = data.leaseId || data.id;
    const stage = data.nextStage || data.stage;
    if (!leaseId || !stage) {
      throw new AppError('VALIDATION_FAILED', 'leaseId and stage required.');
    }
    const lease = Db.get('Leases', leaseId);
    if (!lease) throw new AppError('NOT_FOUND', 'Lease not found: ' + leaseId);

    const valid = ['Active In-Force', 'Expiring Soon', 'Notice Period', 'Renewed', 'Terminated'];
    if (!valid.includes(stage)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid stage: ' + stage);
    }

    lease.stage = stage;
    if (data.notes) lease.notes = (lease.notes ? lease.notes + ' | ' : '') + data.notes;
    lease.updatedAt = new Date().toISOString();
    Db.update('Leases', lease.id, lease);

    if (stage === 'Terminated') {
      const prop = Db.get('Properties', lease.propertyId);
      if (prop) {
        prop.status = 'Vacant';
        prop.updatedAt = new Date().toISOString();
        Db.update('Properties', prop.id, prop);
      }
    }

    Log.info('lease', 'Updated lease stage ' + lease.id + ' to ' + stage);
    return lease;
  }

  function generateMonthlyRentRoll(params, ctx) {
    const billingMonth = (params && params.billingMonth) || todayStr_().slice(0, 7);
    const leases = Db.all('Leases') || [];
    const existing = Db.all('RentRoll') || [];

    const activeLeases = leases.filter(l => l.stage === 'Active In-Force' || l.stage === 'Expiring Soon');
    const createdRecords = [];

    for (const lease of activeLeases) {
      const alreadyGenerated = existing.some(r => r.leaseId === lease.id && r.billingMonth === billingMonth);
      if (alreadyGenerated) continue;

      const dueDay = lease.rentDueDay || 5;
      const dueDate = billingMonth + '-' + String(dueDay).padStart(2, '0');
      const rentAmount = Number(lease.monthlyRent) || 0;
      const maintenanceAmount = Number(lease.maintenanceDue) || 0;
      const utilityAmount = 0;
      const lateFee = 0;
      const totalDue = rentAmount + maintenanceAmount + utilityAmount + lateFee;

      const recordId = 'RNT-' + billingMonth + '-' + nextSeq_('RNT_' + billingMonth, '', 3);
      const record = {
        id: recordId,
        leaseId: lease.id,
        propertyId: lease.propertyId,
        tenantName: lease.tenantName,
        billingMonth,
        rentAmount,
        maintenanceAmount,
        utilityAmount,
        lateFee,
        totalDue,
        paidAmount: 0,
        balanceDue: totalDue,
        dueDate,
        paymentDate: '',
        paymentRef: '',
        status: 'Pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('RentRoll', record);
      createdRecords.push(record);
    }

    Log.info('rentroll', 'Generated ' + createdRecords.length + ' rent demands for ' + billingMonth);
    return { ok: true, billingMonth, count: createdRecords.length, records: createdRecords };
  }

  function recordRentPayment(data, ctx) {
    if (!data || !data.rentId) {
      throw new AppError('VALIDATION_FAILED', 'rentId is required.');
    }
    const rentRecord = Db.get('RentRoll', data.rentId);
    if (!rentRecord) throw new AppError('NOT_FOUND', 'Rent demand record not found: ' + data.rentId);

    const paidAmount = Number(data.paidAmount) || Number(rentRecord.totalDue);
    const paymentDate = toDateString_(data.paymentDate) || todayStr_();
    const paymentRef = String(data.paymentRef || 'Direct UPI / Bank Transfer').trim();

    rentRecord.paidAmount = (Number(rentRecord.paidAmount) || 0) + paidAmount;
    rentRecord.balanceDue = Math.max(0, (Number(rentRecord.totalDue) || 0) - rentRecord.paidAmount);
    rentRecord.paymentDate = paymentDate;
    rentRecord.paymentRef = paymentRef;

    const isLate = rentRecord.dueDate && paymentDate > rentRecord.dueDate;
    rentRecord.status = rentRecord.balanceDue === 0 ? (isLate ? 'Paid Late' : 'Paid On-Time') : 'Pending';
    rentRecord.updatedAt = new Date().toISOString();

    Db.update('RentRoll', rentRecord.id, rentRecord);
    Log.info('rentroll', 'Recorded rent payment of ₹' + paidAmount + ' for ' + rentRecord.id + ' (Ref: ' + paymentRef + ')');
    return rentRecord;
  }

  function listRentRoll(params, ctx) {
    let all = Db.all('RentRoll') || [];
    if (params && params.billingMonth && params.billingMonth !== 'all') {
      all = all.filter(r => r.billingMonth === params.billingMonth);
    }
    if (params && params.status && params.status !== 'all') {
      all = all.filter(r => r.status === params.status);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      all = all.filter(r => (r.tenantName && r.tenantName.toLowerCase().includes(q)) ||
                            (r.id && r.id.toLowerCase().includes(q)) ||
                            (r.paymentRef && r.paymentRef.toLowerCase().includes(q)));
    }
    return { records: all };
  }

  function listDeposits(params, ctx) {
    const deposits = Db.all('Deposits') || [];
    return { deposits };
  }

  function settleDeposit(data, ctx) {
    if (!data || !data.depositId) {
      throw new AppError('VALIDATION_FAILED', 'depositId is required.');
    }
    const deposit = Db.get('Deposits', data.depositId);
    if (!deposit) throw new AppError('NOT_FOUND', 'Deposit record not found: ' + data.depositId);

    const damages = Number(data.deductionDamages) || 0;
    const unpaid = Number(data.deductionUnpaidRent) || 0;
    const totalReceived = Number(deposit.totalDepositReceived) || 0;
    const netRefund = Math.max(0, totalReceived - (damages + unpaid));

    deposit.deductionDamages = damages;
    deposit.deductionUnpaidRent = unpaid;
    deposit.netRefundable = netRefund;
    deposit.refundDate = toDateString_(data.refundDate) || todayStr_();
    deposit.refundRef = String(data.refundRef || 'NEFT Refund').trim();
    deposit.status = 'Refunded & Closed';
    deposit.updatedAt = new Date().toISOString();

    Db.update('Deposits', deposit.id, deposit);
    Log.info('deposit', 'Settled deposit ' + deposit.id + ' with net refund of ₹' + netRefund);
    return deposit;
  }

  function listMaintenance(params, ctx) {
    let all = Db.all('MaintenanceRequests') || [];
    if (params && params.category && params.category !== 'all') {
      all = all.filter(t => t.category === params.category);
    }
    if (params && params.status && params.status !== 'all') {
      all = all.filter(t => t.status === params.status);
    }
    return { tickets: all };
  }

  function createMaintenance(data, ctx) {
    if (!data || !data.propertyId || !data.description) {
      throw new AppError('VALIDATION_FAILED', 'propertyId and description required.');
    }
    const prop = Db.get('Properties', data.propertyId);
    const tenantName = data.tenantName || (prop ? prop.propertyName : 'Tenant');

    const id = nextSeq_('TKT', 'TKT-', 3);
    const record = {
      id,
      propertyId: data.propertyId,
      tenantName,
      category: data.category || 'Plumbing',
      description: data.description,
      reportedDate: toDateString_(data.reportedDate) || todayStr_(),
      vendorName: data.vendorName || '',
      repairCost: Number(data.repairCost) || 0,
      borneBy: data.borneBy || 'Landlord',
      status: 'Reported',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('MaintenanceRequests', record);
    Log.info('maintenance', 'Logged maintenance ticket ' + id + ' (' + record.category + ')');
    return record;
  }

  function updateMaintenanceStatus(data, ctx) {
    if (!data || !data.id || !data.status) {
      throw new AppError('VALIDATION_FAILED', 'id and status required.');
    }
    const ticket = Db.get('MaintenanceRequests', data.id);
    if (!ticket) throw new AppError('NOT_FOUND', 'Ticket not found: ' + data.id);

    const valid = ['Reported', 'Technician Assigned', 'In Progress', 'Resolved'];
    if (!valid.includes(data.status)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid status: ' + data.status);
    }

    ticket.status = data.status;
    if (data.vendorName) ticket.vendorName = data.vendorName;
    if (data.repairCost !== undefined) ticket.repairCost = Number(data.repairCost);
    ticket.updatedAt = new Date().toISOString();

    Db.update('MaintenanceRequests', ticket.id, ticket);
    return ticket;
  }

  function getWhatsAppTemplates(leaseId) {
    const lease = leaseId ? Db.get('Leases', leaseId) : null;
    const name = lease ? lease.tenantName : 'Valued Tenant';
    const prop = lease ? lease.propertyName : 'Unit 402, Sunshine Heights';
    const rent = lease ? lease.monthlyRent : 35000;
    const maint = lease ? lease.maintenanceDue : 3000;
    const total = rent + maint;
    const expDate = lease ? lease.leaseEndDate : todayStr_();
    const phone = lease && lease.tenantPhone ? lease.tenantPhone.replace(/[^0-9]/g, '') : '915550000101';
    const upi = getSetting_('UPI_PAYMENT_VPA', 'rentals@akceleratehq');

    return {
      rentDemand: {
        title: '1. Monthly Rent Demand Invoice',
        phone,
        text: 'Dear ' + name + ', your monthly rent demand for ' + prop + ' is ₹' + total.toLocaleString('en-IN') + ' (Rent ₹' + rent.toLocaleString('en-IN') + ' + Maintenance ₹' + maint.toLocaleString('en-IN') + '). Kindly transfer via UPI to ' + upi + ' on or before the 5th to avoid late fees. Thank you.'
      },
      rentOverdue: {
        title: '2. Urgent Overdue Rent Reminder',
        phone,
        text: 'REMINDER: Dear ' + name + ', your rent payment of ₹' + total.toLocaleString('en-IN') + ' for ' + prop + ' is overdue. A standard late fee of ₹100/day applies. Kindly settle the outstanding balance immediately via UPI: ' + upi + ' to avoid formal lease notice.'
      },
      leaseRenewal: {
        title: '3. 60-Day Lease Expiration & Renewal Notice',
        phone,
        text: 'Dear ' + name + ', your lease agreement for ' + prop + ' will complete its term on ' + expDate + '. We value you as a tenant and would like to propose extending your lease with standard 5% escalation. Kindly let us know if you wish to renew for another 11 months.'
      },
      paymentConfirm: {
        title: '4. Rent Payment Receipt',
        phone,
        text: 'Dear ' + name + ', we acknowledge receipt of ₹' + total.toLocaleString('en-IN') + ' towards monthly rent for ' + prop + '. Your rent roll statement is up to date with zero pending balance. Thank you for prompt payment.'
      },
      depositSettlement: {
        title: '5. Security Deposit Settlement Statement',
        phone,
        text: 'Dear ' + name + ', your move-out inspection for ' + prop + ' is complete. Your initial security deposit was ₹' + (rent * 2).toLocaleString('en-IN') + '. After adjusting approved painting/repair deductions, your net refundable balance will be credited to your bank account within 3 business days.'
      }
    };
  }

  function seedSampleData(ctx) {
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const p1 = {
        id: 'PROP-001',
        propertyName: 'Lodha Parkview Residences',
        unitNumber: 'Flat 1402',
        propertyType: 'Residential Apartment',
        address: 'Worli South, Mumbai',
        ownerLandlord: 'Vikram Singhania',
        ownerPhone: '+91 55500 00102',
        monthlyRent: 85000,
        maintenanceCharge: 7500,
        securityDeposit: 250000,
        furnishingStatus: 'Fully Furnished',
        status: 'Occupied',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const p2 = {
        id: 'PROP-002',
        propertyName: 'DLF Cyber Corporate Park',
        unitNumber: 'Tower B Suite 305',
        propertyType: 'Commercial Office',
        address: 'Cyber City, Gurugram',
        ownerLandlord: 'Suresh Narang',
        ownerPhone: '+91 55500 00103',
        monthlyRent: 140000,
        maintenanceCharge: 16000,
        securityDeposit: 500000,
        furnishingStatus: 'Semi-Furnished',
        status: 'Occupied',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const p3 = {
        id: 'PROP-003',
        propertyName: 'Brigade Metropolis Hub',
        unitNumber: 'Block C 504',
        propertyType: 'Residential Apartment',
        address: 'Whitefield, Bengaluru',
        ownerLandlord: 'Ananya Hegde',
        ownerPhone: '+91 55500 00104',
        monthlyRent: 42000,
        maintenanceCharge: 4000,
        securityDeposit: 120000,
        furnishingStatus: 'Semi-Furnished',
        status: 'Vacant',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('Properties', p1);
      Db.create('Properties', p2);
      Db.create('Properties', p3);

      const l1 = {
        id: 'LSE-2026-001',
        propertyId: 'PROP-001',
        propertyName: 'Lodha Parkview Residences - Flat 1402',
        tenantName: 'Rahul & Priya Mehra',
        tenantPhone: '+91 55500 00105',
        tenantEmail: 'rahul.mehra@example.com',
        tenantPanAadhaar: 'ABCDE1234F',
        leaseStartDate: '2025-12-01',
        leaseEndDate: '2026-10-31',
        lockInMonths: 6,
        monthlyRent: 85000,
        maintenanceDue: 7500,
        securityDepositHeld: 250000,
        escalationPercent: 5,
        rentDueDay: 5,
        leaseDocUrl: '',
        stage: 'Active In-Force',
        notes: 'Includes 1 covered basement car park slot B2-44',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const l2 = {
        id: 'LSE-2026-002',
        propertyId: 'PROP-002',
        propertyName: 'DLF Cyber Corporate Park - Tower B Suite 305',
        tenantName: 'CloudWave Technologies Pvt Ltd',
        tenantPhone: '+91 55500 00106',
        tenantEmail: 'finance.ops@example.org',
        tenantPanAadhaar: '27AABCC5678A1Z2',
        leaseStartDate: '2025-11-15',
        leaseEndDate: '2026-11-14',
        lockInMonths: 12,
        monthlyRent: 140000,
        maintenanceDue: 16000,
        securityDepositHeld: 500000,
        escalationPercent: 8,
        rentDueDay: 7,
        leaseDocUrl: '',
        stage: 'Expiring Soon',
        notes: 'Commercial IT lease | Electricity billed as per sub-meter',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('Leases', l1);
      Db.create('Leases', l2);

      const curMonth = todayStr_().slice(0, 7);
      const r1 = {
        id: 'RNT-' + curMonth + '-001',
        leaseId: 'LSE-2026-001',
        propertyId: 'PROP-001',
        tenantName: 'Rahul & Priya Mehra',
        billingMonth: curMonth,
        rentAmount: 85000,
        maintenanceAmount: 7500,
        utilityAmount: 0,
        lateFee: 0,
        totalDue: 92500,
        paidAmount: 92500,
        balanceDue: 0,
        dueDate: curMonth + '-05',
        paymentDate: curMonth + '-04',
        paymentRef: 'UPI/HDFC/2026/77881',
        status: 'Paid On-Time',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const r2 = {
        id: 'RNT-' + curMonth + '-002',
        leaseId: 'LSE-2026-002',
        propertyId: 'PROP-002',
        tenantName: 'CloudWave Technologies Pvt Ltd',
        billingMonth: curMonth,
        rentAmount: 140000,
        maintenanceAmount: 16000,
        utilityAmount: 4500,
        lateFee: 500,
        totalDue: 161000,
        paidAmount: 0,
        balanceDue: 161000,
        dueDate: curMonth + '-07',
        paymentDate: '',
        paymentRef: '',
        status: 'Pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('RentRoll', r1);
      Db.create('RentRoll', r2);

      const d1 = {
        id: 'DEP-001',
        leaseId: 'LSE-2026-001',
        propertyId: 'PROP-001',
        tenantName: 'Rahul & Priya Mehra',
        totalDepositReceived: 250000,
        deductionDamages: 0,
        deductionUnpaidRent: 0,
        netRefundable: 250000,
        refundDate: '',
        refundRef: '',
        status: 'Held in Escrow',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const d2 = {
        id: 'DEP-002',
        leaseId: 'LSE-2026-002',
        propertyId: 'PROP-002',
        tenantName: 'CloudWave Technologies Pvt Ltd',
        totalDepositReceived: 500000,
        deductionDamages: 0,
        deductionUnpaidRent: 0,
        netRefundable: 500000,
        refundDate: '',
        refundRef: '',
        status: 'Held in Escrow',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('Deposits', d1);
      Db.create('Deposits', d2);

      const t1 = {
        id: 'TKT-001',
        propertyId: 'PROP-001',
        tenantName: 'Rahul & Priya Mehra',
        category: 'Plumbing',
        description: 'Master bathroom shower mixer valve dripping',
        reportedDate: '2026-11-10',
        vendorName: 'Santosh Kumar Plumber',
        repairCost: 1200,
        borneBy: 'Landlord',
        status: 'Resolved',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const t2 = {
        id: 'TKT-002',
        propertyId: 'PROP-002',
        tenantName: 'CloudWave Technologies Pvt Ltd',
        category: 'HVAC / AC',
        description: 'Server room cassette AC error code E4 cooling failure',
        reportedDate: '2026-11-13',
        vendorName: 'CoolBreeze Aircon Services',
        repairCost: 4500,
        borneBy: 'Landlord',
        status: 'In Progress',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('MaintenanceRequests', t1);
      Db.create('MaintenanceRequests', t2);

      Log.info('seed', 'Seeded sample rental properties, leases, rent roll, deposits, and tickets');
      return { ok: true, properties: 3, leases: 2, rentRoll: 2, deposits: 2, tickets: 2 };
    } finally {
      lock.releaseLock();
    }
  }

  function leaseDailyDigest_() {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return;
    try {
      const properties = Db.all('Properties') || [];
      const leases = Db.all('Leases') || [];
      const rentRoll = Db.all('RentRoll') || [];
      const tickets = Db.all('MaintenanceRequests') || [];
      const today = todayStr_();
      const currentMonth = today.slice(0, 7);

      const totalUnits = properties.length;
      let occupiedUnits = 0;
      for (const p of properties) {
        if (p.status === 'Occupied') occupiedUnits++;
      }
      const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

      let mtdCollected = 0;
      let overdueBalance = 0;
      let overdueTenantsCount = 0;

      for (const r of rentRoll) {
        if (r.billingMonth === currentMonth) {
          mtdCollected += (Number(r.paidAmount) || 0);
        }
        if (r.status === 'Overdue' || (r.dueDate && r.dueDate < today && (Number(r.balanceDue) || 0) > 0)) {
          overdueBalance += (Number(r.balanceDue) || 0);
          overdueTenantsCount++;
        }
      }

      let expiring60d = 0;
      for (const l of leases) {
        const days = daysBetween_(today, toDateString_(l.leaseEndDate));
        if (days >= 0 && days <= 60 && l.stage !== 'Terminated' && l.stage !== 'Renewed') {
          expiring60d++;
        }
      }

      let openTickets = 0;
      for (const t of tickets) {
        if (t.status !== 'Resolved') openTickets++;
      }

      const subject = APP.NAME + ' — 8 AM Executive Rental Briefing (' + today + ')';
      const body = 'Good morning,\\n\\n' +
        'Here is your executive rental property portfolio status for ' + today + ':\\n\\n' +
        '• Portfolio Units: ' + totalUnits + ' (' + occupiedUnits + ' Occupied · ' + occupancyRate + '% Occupancy)\\n' +
        '• Month-to-Date Rent Collected: ₹' + mtdCollected.toLocaleString('en-IN') + '\\n' +
        '• Outstanding Overdue Rent Balance: ₹' + overdueBalance.toLocaleString('en-IN') + ' (' + overdueTenantsCount + ' tenant demands)\\n' +
        '• Leases Expiring within 60 Days: ' + expiring60d + '\\n' +
        '• Open Maintenance Repair Tickets: ' + openTickets + '\\n\\n' +
        'Review the Rent Roll and Expirations desk to follow up with tenants promptly.\\n\\n' +
        '— AKcelerateHQ Property Desk Automation';

      const email = getSetting_('DIGEST_EMAIL', '') || effectiveEmail_();
      if (email && email.includes('@')) {
        MailApp.sendEmail(email, subject, body);
        Log.info('digest', 'Dispatched rental daily briefing digest to ' + email);
      }
      return { ok: true, totalUnits, occupiedUnits, occupancyRate, mtdCollected, overdueBalance, expiring60d, openTickets };
    } finally {
      lock.releaseLock();
    }
  }

  return {
    getDashboard,
    listProperties,
    createProperty,
    updatePropertyStatus,
    listLeases,
    getLease,
    createLease,
    updateLeaseStage,
    generateMonthlyRentRoll,
    recordRentPayment,
    listRentRoll,
    listDeposits,
    settleDeposit,
    listMaintenance,
    createMaintenance,
    updateMaintenanceStatus,
    getWhatsAppTemplates,
    seedSampleData,
    leaseDailyDigest_
  };
})();
`;

const schemaDefinitions = `// ============================================================================
// MODULE: Schemas.gs
// ============================================================================

const SCHEMAS = {
  Properties: {
    sheet: 'Properties',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      propertyName: { type: 'string', required: true },
      unitNumber: { type: 'string', required: true },
      propertyType: { type: 'string', required: true },
      address: { type: 'string' },
      ownerLandlord: { type: 'string' },
      ownerPhone: { type: 'string' },
      monthlyRent: { type: 'number', required: true },
      maintenanceCharge: { type: 'number' },
      securityDeposit: { type: 'number' },
      furnishingStatus: { type: 'string' },
      status: { type: 'string', required: true },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  Leases: {
    sheet: 'Leases',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      propertyId: { type: 'string', required: true },
      propertyName: { type: 'string', required: true },
      tenantName: { type: 'string', required: true },
      tenantPhone: { type: 'string' },
      tenantEmail: { type: 'string' },
      tenantPanAadhaar: { type: 'string' },
      leaseStartDate: { type: 'string', required: true },
      leaseEndDate: { type: 'string', required: true },
      lockInMonths: { type: 'number' },
      monthlyRent: { type: 'number', required: true },
      maintenanceDue: { type: 'number' },
      securityDepositHeld: { type: 'number' },
      escalationPercent: { type: 'number' },
      rentDueDay: { type: 'number' },
      leaseDocUrl: { type: 'string' },
      stage: { type: 'string', required: true },
      notes: { type: 'string' },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  RentRoll: {
    sheet: 'RentRoll',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      leaseId: { type: 'string', required: true },
      propertyId: { type: 'string', required: true },
      tenantName: { type: 'string', required: true },
      billingMonth: { type: 'string', required: true },
      rentAmount: { type: 'number', required: true },
      maintenanceAmount: { type: 'number' },
      utilityAmount: { type: 'number' },
      lateFee: { type: 'number' },
      totalDue: { type: 'number', required: true },
      paidAmount: { type: 'number' },
      balanceDue: { type: 'number', required: true },
      dueDate: { type: 'string', required: true },
      paymentDate: { type: 'string' },
      paymentRef: { type: 'string' },
      status: { type: 'string', required: true },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  Deposits: {
    sheet: 'Deposits',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      leaseId: { type: 'string', required: true },
      propertyId: { type: 'string', required: true },
      tenantName: { type: 'string', required: true },
      totalDepositReceived: { type: 'number', required: true },
      deductionDamages: { type: 'number' },
      deductionUnpaidRent: { type: 'number' },
      netRefundable: { type: 'number', required: true },
      refundDate: { type: 'string' },
      refundRef: { type: 'string' },
      status: { type: 'string', required: true },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  MaintenanceRequests: {
    sheet: 'MaintenanceRequests',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      propertyId: { type: 'string', required: true },
      tenantName: { type: 'string' },
      category: { type: 'string', required: true },
      description: { type: 'string', required: true },
      reportedDate: { type: 'string', required: true },
      vendorName: { type: 'string' },
      repairCost: { type: 'number' },
      borneBy: { type: 'string' },
      status: { type: 'string', required: true },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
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
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.getDashboard(p, ctx) },
  'properties.list': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.listProperties(p, ctx) },
  'properties.create': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.createProperty(p, ctx) },
  'properties.updateStatus': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.updatePropertyStatus(p, ctx) },
  'leases.list': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.listLeases(p, ctx) },
  'leases.get': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.getLease(p && (p.id || p.leaseId), ctx) },
  'leases.create': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.createLease(p, ctx) },
  'leases.updateStage': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.updateLeaseStage(p, ctx) },
  'rentroll.list': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.listRentRoll(p, ctx) },
  'rentroll.generate': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.generateMonthlyRentRoll(p, ctx) },
  'rentroll.recordPayment': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.recordRentPayment(p, ctx) },
  'deposits.list': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.listDeposits(p, ctx) },
  'deposits.settle': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.settleDeposit(p, ctx) },
  'maintenance.list': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.listMaintenance(p, ctx) },
  'maintenance.create': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.createMaintenance(p, ctx) },
  'maintenance.updateStatus': { role: 'editor', handler: (p, ctx) => TenantLeaseModule.updateMaintenanceStatus(p, ctx) },
  'whatsapp.templates': { role: 'viewer', handler: (p, ctx) => TenantLeaseModule.getWhatsAppTemplates(p && (p.id || p.leaseId)) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => TenantLeaseModule.seedSampleData(ctx) }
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
  return TenantLeaseModule.seedSampleData(ctx);
}

function leaseDailyDigest_() {
  return TenantLeaseModule.leaseDailyDigest_();
}
`;

function buildFullCode() {
  let out = configHeader + '\n\n';

  for (const mod of CORE_MODULES) {
    const modPath = path.join(SHARED_CORE, mod);
    if (!fs.existsSync(modPath)) {
      throw new Error('Missing core module: ' + modPath);
    }
    const content = fs.readFileSync(modPath, 'utf8');
    out += `// ============================================================================\n`;
    out += `// MODULE: ${mod}\n`;
    out += `// ============================================================================\n\n`;
    out += content.trim() + '\n\n';
  }

  out += leaseModule + '\n\n';
  out += schemaDefinitions + '\n\n';
  out += setupFooter + '\n';

  const targetPath = path.join(APP_ROOT, 'src/Code.gs');
  fs.writeFileSync(targetPath, out, 'utf8');
  console.log(`Successfully generated ${targetPath} (${Math.round(out.length / 1024)} KB)`);
}

buildFullCode();
