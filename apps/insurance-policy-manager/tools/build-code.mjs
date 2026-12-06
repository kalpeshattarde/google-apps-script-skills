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

const configHeader = `/** AKcelerateHQ Insurance Policy & Renewal Manager — consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Insurance Policy & Renewal Manager',
  MENU_LABEL: 'Insurance Desk',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ Insurance Advisory & Risk Management',
    COLOR: '#1d4ed8', // Trust Navy & Cobalt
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

  STORAGE_PREFIX: 'INSURE_'
});

const PAGES = {
  Index: { title: '', minRole: 'none' }
};

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getDatabase_() {
  return Db.init(getSpreadsheet_(), SCHEMAS);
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

const insuranceModule = `// ============================================================================
// MODULE: InsuranceModule.gs
// ============================================================================

const InsuranceModule = (() => {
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
    const policies = Db.all('Policies') || [];
    const claims = Db.all('Claims') || [];
    const clients = Db.all('Clients') || [];
    const today = todayStr_();

    let activePoliciesCount = 0;
    let totalGrossWrittenPremium = 0;
    let expiring30DaysCount = 0;
    let projectedRenewalCommission = 0;
    let pendingClaimsCount = 0;
    let totalClaimedAmount = 0;

    for (const p of policies) {
      const gross = Number(p.grossPremium) || 0;
      const comm = Number(p.commissionAmount) || 0;
      if (p.stage !== 'Lapsed') {
        activePoliciesCount++;
        totalGrossWrittenPremium += gross;
      }
      const daysLeft = daysBetween_(today, toDateString_(p.policyExpiryDate));
      if (daysLeft >= 0 && daysLeft <= 30 && p.stage !== 'Renewed' && p.stage !== 'Lapsed') {
        expiring30DaysCount++;
        projectedRenewalCommission += comm;
      }
    }

    for (const c of claims) {
      if (c.status !== 'Settled' && c.status !== 'Repudiated') {
        pendingClaimsCount++;
        totalClaimedAmount += (Number(c.claimedAmount) || 0);
      }
    }

    const upcomingRenewals = policies.filter(p => {
      const days = daysBetween_(today, toDateString_(p.policyExpiryDate));
      return days >= 0 && days <= 60 && p.stage !== 'Renewed';
    }).sort((a, b) => toDateString_(a.policyExpiryDate).localeCompare(toDateString_(b.policyExpiryDate))).slice(0, 8);

    const recentClaims = claims.slice().reverse().slice(0, 8);
    const recentPolicies = policies.slice().reverse().slice(0, 8);

    return {
      kpis: {
        activePoliciesCount,
        totalGrossWrittenPremium,
        expiring30DaysCount,
        projectedRenewalCommission,
        pendingClaimsCount,
        totalClaimedAmount,
        totalClientsCount: clients.length
      },
      upcomingRenewals,
      recentClaims,
      recentPolicies
    };
  }

  function listPolicies(params, ctx) {
    let all = Db.all('Policies') || [];
    if (params && params.stage && params.stage !== 'all') {
      all = all.filter(p => p.stage === params.stage);
    }
    if (params && params.carrier && params.carrier !== 'all') {
      all = all.filter(p => p.carrier === params.carrier);
    }
    if (params && params.policyClass && params.policyClass !== 'all') {
      all = all.filter(p => p.policyClass === params.policyClass);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      all = all.filter(p => (p.insuredName && p.insuredName.toLowerCase().includes(q)) ||
                            (p.id && p.id.toLowerCase().includes(q)) ||
                            (p.phone && p.phone.includes(q)) ||
                            (p.carrier && p.carrier.toLowerCase().includes(q)));
    }
    return { policies: all };
  }

  function getPolicy(policyId, ctx) {
    if (!policyId) throw new AppError('VALIDATION_FAILED', 'Policy ID required.');
    const policy = Db.get('Policies', policyId);
    if (!policy) throw new AppError('NOT_FOUND', 'Policy not found: ' + policyId);
    const claims = (Db.all('Claims') || []).filter(c => c.policyId === policyId);
    return { policy, claims };
  }

  function createPolicy(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const insuredName = String(data.insuredName || '').trim();
    const carrier = String(data.carrier || '').trim();
    if (!insuredName || !carrier) {
      throw new AppError('VALIDATION_FAILED', 'Insured Name and Carrier are required.');
    }

    const id = nextYearSeq_('POL', 'POL-');
    const netPremium = Number(data.netPremium) || 0;
    const gstRate = 0.18;
    const gstAmount = Math.round(netPremium * gstRate);
    const grossPremium = data.grossPremium ? Number(data.grossPremium) : (netPremium + gstAmount);
    const commissionPercent = Number(data.commissionPercent) >= 0 ? Number(data.commissionPercent) : 15;
    const commissionAmount = Math.round(netPremium * (commissionPercent / 100));

    const startDate = toDateString_(data.policyStartDate) || todayStr_();
    let expiryDate = toDateString_(data.policyExpiryDate);
    if (!expiryDate) {
      const d = new Date(startDate);
      d.setFullYear(d.getFullYear() + 1);
      expiryDate = toDateString_(d);
    }

    const record = {
      id,
      clientId: data.clientId || '',
      insuredName,
      phone: data.phone || '',
      email: data.email || '',
      carrier,
      policyClass: data.policyClass || 'Health',
      sumInsured: Number(data.sumInsured) || 500000,
      netPremium,
      gstAmount,
      grossPremium,
      policyStartDate: startDate,
      policyExpiryDate: expiryDate,
      commissionPercent,
      commissionAmount,
      policyDocUrl: data.policyDocUrl || '',
      stage: data.stage || 'Active In-Force',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('Policies', record);

    // Auto-create or link client
    if (insuredName) {
      let client = (Db.all('Clients') || []).find(c => c.clientName.toLowerCase() === insuredName.toLowerCase());
      if (!client) {
        client = {
          id: nextSeq_('CLI', 'CLI-', 3),
          clientName: insuredName,
          clientType: data.clientType || 'Individual',
          phone: data.phone || '',
          email: data.email || '',
          panGstin: data.panGstin || '',
          totalPolicies: 1,
          totalAnnualPremium: grossPremium,
          status: 'Active'
        };
        Db.create('Clients', client);
      } else {
        client.totalPolicies = (Number(client.totalPolicies) || 0) + 1;
        client.totalAnnualPremium = (Number(client.totalAnnualPremium) || 0) + grossPremium;
        Db.update('Clients', client.id, client);
      }
      record.clientId = client.id;
      Db.update('Policies', record.id, record);
    }

    Log.info('policy', 'Created policy ' + id + ' for ' + insuredName, { carrier, grossPremium });
    return record;
  }

  function updatePolicyStage(data, ctx) {
    if (!data) throw new AppError('VALIDATION_FAILED', 'Data required.');
    const policyId = data.policyId || data.id;
    const stage = data.nextStage || data.stage;
    if (!policyId || !stage) {
      throw new AppError('VALIDATION_FAILED', 'policyId and stage are required.');
    }
    const policy = Db.get('Policies', policyId);
    if (!policy) throw new AppError('NOT_FOUND', 'Policy not found: ' + policyId);

    const validStages = ['Active In-Force', 'Expiring Soon', 'Grace Period', 'Renewed', 'Lapsed'];
    if (!validStages.includes(stage)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid stage: ' + stage);
    }

    policy.stage = stage;
    if (data.notes) policy.notes = (policy.notes ? policy.notes + ' | ' : '') + data.notes;
    policy.updatedAt = new Date().toISOString();
    Db.update('Policies', policy.id, policy);

    Log.info('policy', 'Updated stage for ' + policy.id + ' to ' + stage);
    return policy;
  }

  function listRenewals(params, ctx) {
    const policies = Db.all('Policies') || [];
    const today = todayStr_();

    const renewals = [];
    for (const p of policies) {
      const exp = toDateString_(p.policyExpiryDate);
      const days = daysBetween_(today, exp);
      let urgency = 'Over 30 Days';
      if (days <= 0) urgency = 'Expired';
      else if (days <= 7) urgency = 'Critical';
      else if (days <= 15) urgency = '15 Days';
      else if (days <= 30) urgency = '30 Days';

      renewals.push({
        id: 'RNW-' + p.id,
        policyId: p.id,
        insuredName: p.insuredName,
        phone: p.phone,
        carrier: p.carrier,
        policyClass: p.policyClass,
        expiryDate: exp,
        daysRemaining: days,
        grossPremium: p.grossPremium,
        sumInsured: p.sumInsured,
        urgency,
        stage: p.stage
      });
    }

    let filtered = renewals;
    if (params && params.urgency && params.urgency !== 'all') {
      filtered = filtered.filter(r => r.urgency === params.urgency);
    }
    filtered.sort((a, b) => a.daysRemaining - b.daysRemaining);
    return { renewals: filtered };
  }

  function recordRenewalPayment(data, ctx) {
    if (!data || !data.policyId) {
      throw new AppError('VALIDATION_FAILED', 'policyId is required.');
    }
    const policy = Db.get('Policies', data.policyId);
    if (!policy) throw new AppError('NOT_FOUND', 'Policy not found: ' + data.policyId);

    policy.stage = 'Renewed';
    const oldExp = new Date(toDateString_(policy.policyExpiryDate));
    oldExp.setFullYear(oldExp.getFullYear() + 1);
    policy.policyExpiryDate = toDateString_(oldExp);
    policy.notes = (policy.notes ? policy.notes + ' | ' : '') + 'Renewed on ' + todayStr_() + ' (Ref: ' + (data.paymentRef || 'Direct') + ')';
    policy.updatedAt = new Date().toISOString();
    Db.update('Policies', policy.id, policy);

    Log.info('renewal', 'Recorded renewal for ' + policy.id + ' until ' + policy.policyExpiryDate);
    return policy;
  }

  function listClaims(params, ctx) {
    let all = Db.all('Claims') || [];
    if (params && params.policyId) {
      all = all.filter(c => c.policyId === params.policyId);
    }
    if (params && params.status && params.status !== 'all') {
      all = all.filter(c => c.status === params.status);
    }
    return { claims: all };
  }

  function createClaim(data, ctx) {
    if (!data || !data.policyId || !data.claimType) {
      throw new AppError('VALIDATION_FAILED', 'policyId and claimType are required.');
    }
    const policy = Db.get('Policies', data.policyId);
    if (!policy) throw new AppError('NOT_FOUND', 'Policy not found: ' + data.policyId);

    const id = nextYearSeq_('CLM', 'CLM-');
    const claimedAmount = Number(data.claimedAmount) || 0;
    const record = {
      id,
      policyId: data.policyId,
      insuredName: policy.insuredName,
      dateOfLoss: toDateString_(data.dateOfLoss) || todayStr_(),
      claimType: data.claimType,
      tpaName: data.tpaName || '',
      claimedAmount,
      approvedAmount: 0,
      deductibleAmount: Number(data.deductibleAmount) || 0,
      status: 'Intimated',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    Db.create('Claims', record);
    Log.info('claim', 'Intimated claim ' + id + ' for policy ' + data.policyId, { claimedAmount });
    return record;
  }

  function updateClaimStatus(data, ctx) {
    if (!data || !data.id || !data.status) {
      throw new AppError('VALIDATION_FAILED', 'Claim id and status are required.');
    }
    const claim = Db.get('Claims', data.id);
    if (!claim) throw new AppError('NOT_FOUND', 'Claim not found: ' + data.id);

    const valid = ['Intimated', 'Surveyor Appointed', 'Documents Submitted', 'Approved / Cashless', 'Settled', 'Repudiated'];
    if (!valid.includes(data.status)) {
      throw new AppError('VALIDATION_FAILED', 'Invalid claim status: ' + data.status);
    }

    claim.status = data.status;
    if (data.approvedAmount !== undefined) claim.approvedAmount = Number(data.approvedAmount);
    if (data.notes) claim.notes = (claim.notes ? claim.notes + ' | ' : '') + data.notes;
    claim.updatedAt = new Date().toISOString();
    Db.update('Claims', claim.id, claim);

    Log.info('claim', 'Updated claim ' + claim.id + ' status to ' + data.status);
    return claim;
  }

  function listClients(params, ctx) {
    const clients = Db.all('Clients') || [];
    return { clients };
  }

  function createClient(data, ctx) {
    if (!data || !data.clientName) {
      throw new AppError('VALIDATION_FAILED', 'Client name required.');
    }
    const id = nextSeq_('CLI', 'CLI-', 3);
    const record = {
      id,
      clientName: data.clientName,
      clientType: data.clientType || 'Individual',
      phone: data.phone || '',
      email: data.email || '',
      panGstin: data.panGstin || '',
      totalPolicies: 0,
      totalAnnualPremium: 0,
      status: 'Active'
    };
    Db.create('Clients', record);
    return record;
  }

  function listCommissions(params, ctx) {
    const policies = Db.all('Policies') || [];
    const commissions = policies.map(p => ({
      id: 'COM-' + p.id,
      policyId: p.id,
      carrier: p.carrier,
      insuredName: p.insuredName,
      netPremium: p.netPremium,
      commissionPercent: p.commissionPercent,
      commissionAmount: p.commissionAmount,
      subAgentShare: Math.round(p.commissionAmount * 0.4), // 40% POSP sharing
      netAgencyIncome: Math.round(p.commissionAmount * 0.6),
      status: p.stage === 'Lapsed' ? 'Lapsed' : 'Earned'
    }));
    return { commissions };
  }

  function getWhatsAppTemplates(policyId) {
    const policy = policyId ? Db.get('Policies', policyId) : null;
    const name = policy ? policy.insuredName : 'Valued Policyholder';
    const polNum = policy ? policy.id : 'POL-2026-001';
    const carrier = policy ? policy.carrier : 'HDFC ERGO';
    const premium = policy ? policy.grossPremium : 18500;
    const expDate = policy ? policy.policyExpiryDate : todayStr_();
    const phone = policy && policy.phone ? policy.phone.replace(/[^0-9]/g, '') : '915550000101';

    return {
      renewal30d: {
        title: '1. 30-Day Policy Renewal Notice',
        phone,
        text: 'Dear ' + name + ', your ' + carrier + ' policy (' + polNum + ') expires on ' + expDate + '. The renewal premium is ₹' + premium.toLocaleString('en-IN') + ' including GST and accrued No Claim Bonus. Kindly reply here to renew and maintain uninterrupted coverage.'
      },
      renewal7d: {
        title: '2. 7-Day Urgent Expiry Alert',
        phone,
        text: 'URGENT: Dear ' + name + ', your ' + carrier + ' policy ' + polNum + ' expires in 7 days (' + expDate + '). Renewing before expiration is essential to protect your accrued No Claim Bonus and prevent vehicle/health coverage lapse. Reply to confirm renewal today.'
      },
      claimIntimation: {
        title: '3. Claim Intimation Acknowledgment',
        phone,
        text: 'Dear ' + name + ', your claim for policy ' + polNum + ' has been logged. Our claims desk is coordinating with ' + carrier + ' TPA. Keep all discharge summaries, original bills, and investigation reports ready for swift settlement.'
      },
      paymentConfirm: {
        title: '4. Renewal Payment Confirmation & Policy PDF',
        phone,
        text: 'Dear ' + name + ', we have received your renewal premium of ₹' + premium.toLocaleString('en-IN') + ' for ' + carrier + ' policy ' + polNum + '. Your renewed policy schedule is being issued and will be delivered shortly. Thank you for your continued trust.'
      }
    };
  }

  function seedSampleData(ctx) {
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const c1 = {
        id: 'CLI-001',
        clientName: 'Dr. Anand Ramanathan',
        clientType: 'Individual',
        phone: '+91 55500 00101',
        email: 'anand.ramanathan@example.com',
        panGstin: 'AABPR1234F',
        totalPolicies: 2,
        totalAnnualPremium: 68500,
        status: 'Active'
      };
      const c2 = {
        id: 'CLI-002',
        clientName: 'Apex Logistics Fleet Pvt Ltd',
        clientType: 'Corporate',
        phone: '+91 55500 00102',
        email: 'accounts.apex@example.org',
        panGstin: '27AABCA1234A1Z5',
        totalPolicies: 2,
        totalAnnualPremium: 284000,
        status: 'Active'
      };
      const c3 = {
        id: 'CLI-003',
        clientName: 'Pooja Kashyap',
        clientType: 'Individual',
        phone: '+91 55500 00103',
        email: 'pooja.kashyap@example.com',
        panGstin: 'AAXPK9876K',
        totalPolicies: 1,
        totalAnnualPremium: 22400,
        status: 'Active'
      };

      Db.create('Clients', c1);
      Db.create('Clients', c2);
      Db.create('Clients', c3);

      const p1 = {
        id: 'POL-2026-001',
        clientId: 'CLI-001',
        insuredName: 'Dr. Anand Ramanathan',
        phone: '+91 55500 00101',
        email: 'anand.ramanathan@example.com',
        carrier: 'Care Health Insurance',
        policyClass: 'Health',
        sumInsured: 2500000,
        netPremium: 38000,
        gstAmount: 6840,
        grossPremium: 44840,
        policyStartDate: '2025-12-05',
        policyExpiryDate: '2026-12-04',
        commissionPercent: 15,
        commissionAmount: 5700,
        policyDocUrl: '',
        stage: 'Active In-Force',
        notes: 'Family Floater 2 Adults + 1 Child | Zone 1 Premium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const p2 = {
        id: 'POL-2026-002',
        clientId: 'CLI-001',
        insuredName: 'Dr. Anand Ramanathan',
        phone: '+91 55500 00101',
        email: 'anand.ramanathan@example.com',
        carrier: 'HDFC ERGO General Insurance',
        policyClass: 'Motor Comprehensive',
        sumInsured: 1450000,
        netPremium: 20050,
        gstAmount: 3609,
        grossPremium: 23659,
        policyStartDate: '2025-11-28',
        policyExpiryDate: '2026-11-27',
        commissionPercent: 12.5,
        commissionAmount: 2506,
        policyDocUrl: '',
        stage: 'Expiring Soon',
        notes: 'Mercedes C-Class | Accrued 45% NCB Discount',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const p3 = {
        id: 'POL-2026-003',
        clientId: 'CLI-002',
        insuredName: 'Apex Logistics Fleet Pvt Ltd',
        phone: '+91 55500 00102',
        email: 'accounts.apex@example.org',
        carrier: 'ICICI Lombard General Insurance',
        policyClass: 'Commercial Fire & Burglary',
        sumInsured: 50000000,
        netPremium: 145000,
        gstAmount: 26100,
        grossPremium: 171100,
        policyStartDate: '2026-01-15',
        policyExpiryDate: '2027-01-14',
        commissionPercent: 10,
        commissionAmount: 14500,
        policyDocUrl: '',
        stage: 'Active In-Force',
        notes: 'Central Warehouse Bhiwandi | Includes STFI cover',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const p4 = {
        id: 'POL-2026-004',
        clientId: 'CLI-003',
        insuredName: 'Pooja Kashyap',
        phone: '+91 55500 00103',
        email: 'pooja.kashyap@example.com',
        carrier: 'Star Health & Allied Insurance',
        policyClass: 'Health',
        sumInsured: 1000000,
        netPremium: 18983,
        gstAmount: 3417,
        grossPremium: 22400,
        policyStartDate: '2025-11-20',
        policyExpiryDate: '2026-11-19',
        commissionPercent: 15,
        commissionAmount: 2847,
        policyDocUrl: '',
        stage: 'Expiring Soon',
        notes: 'Star Comprehensive Plan | 50% NCB bonus active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('Policies', p1);
      Db.create('Policies', p2);
      Db.create('Policies', p3);
      Db.create('Policies', p4);

      const clm1 = {
        id: 'CLM-2026-001',
        policyId: 'POL-2026-001',
        insuredName: 'Dr. Anand Ramanathan',
        dateOfLoss: '2026-10-18',
        claimType: 'Cashless Hospitalization',
        tpaName: 'Medi Assist TPA',
        claimedAmount: 185000,
        approvedAmount: 172000,
        deductibleAmount: 13000,
        status: 'Settled',
        notes: 'Laparoscopic Appendectomy at Fortis Hospital Mulund | Cashless pre-auth cleared',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const clm2 = {
        id: 'CLM-2026-002',
        policyId: 'POL-2026-002',
        insuredName: 'Dr. Anand Ramanathan',
        dateOfLoss: '2026-11-08',
        claimType: 'Motor Accidental Damage',
        tpaName: 'HDFC In-house Motor Surveyor',
        claimedAmount: 48000,
        approvedAmount: 0,
        deductibleAmount: 2000,
        status: 'Surveyor Appointed',
        notes: 'Front bumper damage at authorized workshop | Surveyor inspection scheduled',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      Db.create('Claims', clm1);
      Db.create('Claims', clm2);

      Log.info('seed', 'Seeded sample insurance policies, claims, and client records');
      return { ok: true, policies: 4, clients: 3, claims: 2 };
    } finally {
      lock.releaseLock();
    }
  }

  function insuranceDailyDigest_() {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return;
    try {
      const policies = Db.all('Policies') || [];
      const claims = Db.all('Claims') || [];
      const today = todayStr_();

      let activeCount = 0;
      let exp30dCount = 0;
      let exp7dCount = 0;
      let pendingClaimsCount = 0;
      let totalGWP = 0;

      for (const p of policies) {
        if (p.stage !== 'Lapsed') {
          activeCount++;
          totalGWP += (Number(p.grossPremium) || 0);
        }
        const days = daysBetween_(today, toDateString_(p.policyExpiryDate));
        if (days >= 0 && days <= 30 && p.stage !== 'Renewed' && p.stage !== 'Lapsed') {
          exp30dCount++;
          if (days <= 7) exp7dCount++;
        }
      }

      for (const c of claims) {
        if (c.status !== 'Settled' && c.status !== 'Repudiated') {
          pendingClaimsCount++;
        }
      }

      const subject = APP.NAME + ' — 8 AM Executive Renewal Briefing (' + today + ')';
      const body = 'Good morning,\\n\\n' +
        'Here is your executive insurance portfolio status for ' + today + ':\\n\\n' +
        '• Active In-Force Policies: ' + activeCount + '\\n' +
        '• Total Gross Written Premium (GWP): ₹' + totalGWP.toLocaleString('en-IN') + '\\n' +
        '• Policies Expiring within 30 Days: ' + exp30dCount + '\\n' +
        '• URGENT Expirations (≤ 7 Days / NCB Risk): ' + exp7dCount + '\\n' +
        '• Open Claims Under Assessment: ' + pendingClaimsCount + '\\n\\n' +
        'Review the renewal desk to ensure client coverage continuity.\\n\\n' +
        '— AKcelerateHQ Insurance Desk Automation';

      const email = getSetting_('DIGEST_EMAIL', '') || effectiveEmail_();
      if (email && email.includes('@')) {
        MailApp.sendEmail(email, subject, body);
        Log.info('digest', 'Dispatched insurance daily digest to ' + email);
      }
      return { ok: true, activeCount, exp30dCount, exp7dCount, pendingClaimsCount };
    } finally {
      lock.releaseLock();
    }
  }

  return {
    getDashboard,
    listPolicies,
    getPolicy,
    createPolicy,
    updatePolicyStage,
    listRenewals,
    recordRenewalPayment,
    listClaims,
    createClaim,
    updateClaimStatus,
    listClients,
    createClient,
    listCommissions,
    getWhatsAppTemplates,
    seedSampleData,
    insuranceDailyDigest_
  };
})();
`;

const schemaDefinitions = `// ============================================================================
// MODULE: Schemas.gs
// ============================================================================

const SCHEMAS = {
  Policies: {
    sheet: 'Policies',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      clientId: { type: 'string' },
      insuredName: { type: 'string', required: true },
      phone: { type: 'string' },
      email: { type: 'string' },
      carrier: { type: 'string', required: true },
      policyClass: { type: 'string', required: true },
      sumInsured: { type: 'number', required: true },
      netPremium: { type: 'number', required: true },
      gstAmount: { type: 'number', required: true },
      grossPremium: { type: 'number', required: true },
      policyStartDate: { type: 'string', required: true },
      policyExpiryDate: { type: 'string', required: true },
      commissionPercent: { type: 'number' },
      commissionAmount: { type: 'number' },
      policyDocUrl: { type: 'string' },
      stage: { type: 'string', required: true },
      notes: { type: 'string' },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  Claims: {
    sheet: 'Claims',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      policyId: { type: 'string', required: true },
      insuredName: { type: 'string', required: true },
      dateOfLoss: { type: 'string', required: true },
      claimType: { type: 'string', required: true },
      tpaName: { type: 'string' },
      claimedAmount: { type: 'number', required: true },
      approvedAmount: { type: 'number' },
      deductibleAmount: { type: 'number' },
      status: { type: 'string', required: true },
      notes: { type: 'string' },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' }
    }
  },
  Clients: {
    sheet: 'Clients',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      clientName: { type: 'string', required: true },
      clientType: { type: 'string', required: true },
      phone: { type: 'string' },
      email: { type: 'string' },
      panGstin: { type: 'string' },
      totalPolicies: { type: 'number' },
      totalAnnualPremium: { type: 'number' },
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
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => InsuranceModule.getDashboard(p, ctx) },
  'policies.list': { role: 'viewer', handler: (p, ctx) => InsuranceModule.listPolicies(p, ctx) },
  'policies.get': { role: 'viewer', handler: (p, ctx) => InsuranceModule.getPolicy(p && (p.id || p.policyId), ctx) },
  'policies.create': { role: 'editor', handler: (p, ctx) => InsuranceModule.createPolicy(p, ctx) },
  'policies.updateStage': { role: 'editor', handler: (p, ctx) => InsuranceModule.updatePolicyStage(p, ctx) },
  'renewals.list': { role: 'viewer', handler: (p, ctx) => InsuranceModule.listRenewals(p, ctx) },
  'renewals.pay': { role: 'editor', handler: (p, ctx) => InsuranceModule.recordRenewalPayment(p, ctx) },
  'claims.list': { role: 'viewer', handler: (p, ctx) => InsuranceModule.listClaims(p, ctx) },
  'claims.create': { role: 'editor', handler: (p, ctx) => InsuranceModule.createClaim(p, ctx) },
  'claims.updateStatus': { role: 'editor', handler: (p, ctx) => InsuranceModule.updateClaimStatus(p, ctx) },
  'clients.list': { role: 'viewer', handler: (p, ctx) => InsuranceModule.listClients(p, ctx) },
  'clients.create': { role: 'editor', handler: (p, ctx) => InsuranceModule.createClient(p, ctx) },
  'commissions.list': { role: 'viewer', handler: (p, ctx) => InsuranceModule.listCommissions(p, ctx) },
  'whatsapp.templates': { role: 'viewer', handler: (p, ctx) => InsuranceModule.getWhatsAppTemplates(p && (p.id || p.policyId)) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => InsuranceModule.seedSampleData(ctx) }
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
  return seedSampleData_(ctx);
}

function seedSampleData_(ctx) {
  return InsuranceModule.seedSampleData(ctx);
}

function insuranceDailyDigest_() {
  return InsuranceModule.insuranceDailyDigest_();
}
`;

function buildFullCode() {
  let out = configHeader + '\n\n';

  for (const mod of CORE_MODULES) {
    const modFile = path.join(SHARED_CORE, mod);
    const content = fs.readFileSync(modFile, 'utf8');
    out += '// ============================================================================\n';
    out += '// MODULE: ' + mod + '\n';
    out += '// ============================================================================\n\n';
    out += content + '\n\n';
  }

  out += insuranceModule + '\n\n';
  out += schemaDefinitions + '\n\n';
  out += setupFooter;

  const destFile = path.join(APP_ROOT, 'src/Code.gs');
  fs.writeFileSync(destFile, out, 'utf8');
  console.log('Successfully generated ' + destFile + ' (' + Math.round(out.length / 1024) + ' KB)');
}

buildFullCode();
