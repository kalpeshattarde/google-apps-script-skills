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

const configHeader = `/** AKcelerateHQ Coworking Space & Flexible Desk Booking Manager - consolidated backend. */

// ============================================================================
// MODULE: Config.gs
// ============================================================================

const APP = Object.freeze({
  NAME: 'AKcelerateHQ Coworking Space & Flexible Desk Booking Manager',
  MENU_LABEL: 'Coworking Desk',
  BRAND: Object.freeze({
    COMPANY_NAME: 'AKcelerateHQ Coworking & Shared Workspaces',
    COLOR: '#0d9488', // Emerald Teal & Deep Slate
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

  STORAGE_PREFIX: 'COWORK_',

  SETTINGS: Object.freeze({
    DIGEST_EMAIL: '',
    GST_PERCENT: '18',
    WIFI_SSID: 'AKcelerate-Guest',
    WIFI_DEFAULT_KEY: 'Cowork@2026',
    UPI_PAYMENT_VPA: 'coworking@akceleratehq',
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

const appSpecificModule = `// ============================================================================
// MODULE: CoworkingModule.gs
// ============================================================================

const CoworkingModule = (() => {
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
    const desks = Db.all('DeskInventory') || [];
    const members = Db.all('MemberCompanies') || [];
    const bookings = Db.all('DeskBookings') || [];
    const meetings = Db.all('MeetingRoomReservations') || [];
    const invoices = Db.all('CoworkInvoices') || [];

    const totalDesksCount = desks.length;
    const occupiedDesksCount = desks.filter(d => d.status === 'Occupied / Reserved').length;
    const occupancyRate = totalDesksCount > 0 ? Math.round((occupiedDesksCount / totalDesksCount) * 100) : 0;
    const activeMembersCount = members.filter(m => m.status === 'Active Member').length;

    const today = todayStr_();
    const todayMeetings = meetings.filter(m => m.reservationDate === today && m.status !== 'Cancelled');
    const todayMeetingsCount = todayMeetings.length;

    let mtdBilledRevenue = 0;
    for (const inv of invoices) {
      mtdBilledRevenue += Number(inv.grossTotalAmount || 0);
    }

    return {
      kpis: {
        totalDesksCount,
        occupiedDesksCount,
        occupancyRate,
        activeMembersCount,
        todayMeetingsCount,
        mtdBilledRevenue
      },
      recentBookings: bookings.slice(-8).reverse(),
      todayMeetings: todayMeetings.slice(0, 6)
    };
  }

  function listDesks(params, ctx) {
    let rows = Db.all('DeskInventory') || [];
    if (params && params.deskType) {
      rows = rows.filter(r => r.deskType === params.deskType);
    }
    if (params && params.status) {
      rows = rows.filter(r => r.status === params.status);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      rows = rows.filter(r =>
        (r.deskNumber && r.deskNumber.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q)) ||
        (r.floorZone && r.floorZone.toLowerCase().includes(q)) ||
        (r.amenities && r.amenities.toLowerCase().includes(q))
      );
    }
    return { desks: rows };
  }

  function createDesk(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Desk payload is required.');
    if (!params.deskNumber) throw new AppError('BAD_REQUEST', 'Desk number/name is required.');
    if (!params.deskType) throw new AppError('BAD_REQUEST', 'Desk type is required.');

    const id = nextSeq_('DESK', 'DSK-', 3);
    const record = {
      id,
      deskNumber: String(params.deskNumber).trim(),
      deskType: params.deskType,
      floorZone: String(params.floorZone || 'Ground Floor Open Bay').trim(),
      dailyPassRate: Number(params.dailyPassRate || 500),
      monthlyRetainerRate: Number(params.monthlyRetainerRate || 8500),
      hourlyMeetingRate: Number(params.hourlyMeetingRate || 600),
      amenities: String(params.amenities || 'Ergonomic Chair, High-speed LAN, Power Outlets').trim(),
      status: params.status || 'Available'
    };

    Db.create('DeskInventory', record);
    return { desk: record };
  }

  function updateDeskStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Desk id is required.');
    const desk = Db.get('DeskInventory', params.id);
    if (!desk) throw new AppError('NOT_FOUND', 'Desk not found: ' + params.id);

    const updates = {};
    if (params.status) updates.status = params.status;
    if (params.monthlyRetainerRate) updates.monthlyRetainerRate = Number(params.monthlyRetainerRate);
    if (params.dailyPassRate) updates.dailyPassRate = Number(params.dailyPassRate);
    if (params.hourlyMeetingRate) updates.hourlyMeetingRate = Number(params.hourlyMeetingRate);

    const updated = Db.update('DeskInventory', desk.id, updates);
    return { desk: updated };
  }

  function listMembers(params, ctx) {
    let rows = Db.all('MemberCompanies') || [];
    if (params && params.status) {
      rows = rows.filter(r => r.status === params.status);
    }
    if (params && params.planType) {
      rows = rows.filter(r => r.planType === params.planType);
    }
    if (params && params.search) {
      const q = String(params.search).toLowerCase();
      rows = rows.filter(r =>
        (r.companyName && r.companyName.toLowerCase().includes(q)) ||
        (r.primaryContact && r.primaryContact.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q)) ||
        (r.contactPhone && r.contactPhone.toLowerCase().includes(q))
      );
    }
    return { members: rows };
  }

  function getMember(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Member id is required.');
    const member = Db.get('MemberCompanies', params.id);
    if (!member) throw new AppError('NOT_FOUND', 'Member company not found: ' + params.id);

    const bookings = (Db.all('DeskBookings') || []).filter(b => b.memberId === member.id);
    const meetings = (Db.all('MeetingRoomReservations') || []).filter(m => m.memberId === member.id);
    const invoices = (Db.all('CoworkInvoices') || []).filter(i => i.memberId === member.id);

    return {
      member,
      bookings,
      meetings,
      invoices
    };
  }

  function createMember(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Member payload is required.');
    if (!params.companyName) throw new AppError('BAD_REQUEST', 'Company name is required.');
    if (!params.primaryContact) throw new AppError('BAD_REQUEST', 'Primary contact person is required.');
    if (!params.contactPhone) throw new AppError('BAD_REQUEST', 'Contact phone is required.');

    const id = nextSeq_('MEMBER', 'MBR-', 3);
    const record = {
      id,
      companyName: String(params.companyName).trim(),
      brandName: String(params.brandName || params.companyName).trim(),
      primaryContact: String(params.primaryContact).trim(),
      contactPhone: String(params.contactPhone).trim(),
      contactEmail: String(params.contactEmail || '').trim(),
      gstin: String(params.gstin || '').trim(),
      planType: params.planType || 'Dedicated Team Desk',
      activeDesksCount: Number(params.activeDesksCount || 1),
      securityDepositAmount: Number(params.securityDepositAmount || 15000),
      joinDate: toDateString_(params.joinDate) || todayStr_(),
      status: params.status || 'Active Member'
    };

    Db.create('MemberCompanies', record);
    return { member: record };
  }

  function updateMemberStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Member id is required.');
    const member = Db.get('MemberCompanies', params.id);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + params.id);

    const updates = {};
    if (params.status) updates.status = params.status;
    if (params.activeDesksCount !== undefined) updates.activeDesksCount = Number(params.activeDesksCount);
    if (params.planType) updates.planType = params.planType;

    const updated = Db.update('MemberCompanies', member.id, updates);
    return { member: updated };
  }

  function listBookings(params, ctx) {
    let rows = Db.all('DeskBookings') || [];
    if (params && params.memberId) {
      rows = rows.filter(r => r.memberId === params.memberId);
    }
    if (params && params.deskId) {
      rows = rows.filter(r => r.deskId === params.deskId);
    }
    if (params && params.bookingStatus) {
      rows = rows.filter(r => r.bookingStatus === params.bookingStatus);
    }
    return { bookings: rows };
  }

  function createBooking(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Booking payload is required.');
    if (!params.deskId) throw new AppError('BAD_REQUEST', 'Desk selection is required.');
    if (!params.memberId) throw new AppError('BAD_REQUEST', 'Member selection is required.');

    const desk = Db.get('DeskInventory', params.deskId);
    if (!desk) throw new AppError('NOT_FOUND', 'Desk not found: ' + params.deskId);
    const member = Db.get('MemberCompanies', params.memberId);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + params.memberId);

    const id = nextYearSeq_('BKG', 'BKG-');
    const record = {
      id,
      bookingDate: toDateString_(params.bookingDate) || todayStr_(),
      memberId: member.id,
      deskId: desk.id,
      bookingType: params.bookingType || 'Day Pass',
      startTime: String(params.startTime || '09:00').trim(),
      endTime: String(params.endTime || '18:00').trim(),
      visitorName: String(params.visitorName || member.primaryContact).trim(),
      paymentStatus: params.paymentStatus || 'Paid via UPI',
      bookingStatus: params.bookingStatus || 'Confirmed'
    };

    Db.create('DeskBookings', record);

    // Update desk status to Occupied if Monthly Lease
    if (record.bookingType === 'Monthly Lease') {
      Db.update('DeskInventory', desk.id, { status: 'Occupied / Reserved' });
    }

    return { booking: record };
  }

  function updateBookingStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Booking id is required.');
    const bkg = Db.get('DeskBookings', params.id);
    if (!bkg) throw new AppError('NOT_FOUND', 'Booking not found: ' + params.id);

    const updates = {};
    if (params.bookingStatus) updates.bookingStatus = params.bookingStatus;
    if (params.paymentStatus) updates.paymentStatus = params.paymentStatus;

    const updated = Db.update('DeskBookings', bkg.id, updates);
    return { booking: updated };
  }

  function listMeetings(params, ctx) {
    let rows = Db.all('MeetingRoomReservations') || [];
    if (params && params.deskId) {
      rows = rows.filter(r => r.deskId === params.deskId);
    }
    if (params && params.memberId) {
      rows = rows.filter(r => r.memberId === params.memberId);
    }
    if (params && params.reservationDate) {
      rows = rows.filter(r => r.reservationDate === params.reservationDate);
    }
    return { meetings: rows };
  }

  function createMeetingReservation(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Meeting reservation payload is required.');
    if (!params.deskId) throw new AppError('BAD_REQUEST', 'Meeting room desk id is required.');
    if (!params.memberId) throw new AppError('BAD_REQUEST', 'Member id is required.');
    if (!params.meetingTitle) throw new AppError('BAD_REQUEST', 'Meeting title is required.');
    if (!params.timeSlot) throw new AppError('BAD_REQUEST', 'Meeting time slot is required.');

    const desk = Db.get('DeskInventory', params.deskId);
    if (!desk) throw new AppError('NOT_FOUND', 'Room not found: ' + params.deskId);
    const member = Db.get('MemberCompanies', params.memberId);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + params.memberId);

    const resDate = toDateString_(params.reservationDate) || todayStr_();

    // Conflict Check: Ensure no active reservation on same room, date and timeSlot
    const existing = Db.all('MeetingRoomReservations') || [];
    const conflict = existing.find(m =>
      m.deskId === desk.id &&
      m.reservationDate === resDate &&
      m.timeSlot === params.timeSlot &&
      m.status !== 'Cancelled'
    );
    if (conflict) {
      throw new AppError('CONFLICT', 'Meeting room slot already reserved: ' + params.timeSlot + ' on ' + resDate);
    }

    const id = nextYearSeq_('MTG', 'MTG-');
    const duration = Number(params.durationHours || 1);
    const hourlyRate = Number(desk.hourlyMeetingRate || 600);
    const charged = duration * hourlyRate;

    const record = {
      id,
      reservationDate: resDate,
      deskId: desk.id,
      memberId: member.id,
      meetingTitle: String(params.meetingTitle).trim(),
      timeSlot: String(params.timeSlot).trim(),
      durationHours: duration,
      creditsUsed: Number(params.creditsUsed || 0),
      amountCharged: charged,
      status: params.status || 'Booked'
    };

    Db.create('MeetingRoomReservations', record);
    return { meeting: record };
  }

  function cancelMeetingReservation(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Meeting reservation id is required.');
    const mtg = Db.get('MeetingRoomReservations', params.id);
    if (!mtg) throw new AppError('NOT_FOUND', 'Meeting reservation not found: ' + params.id);

    const updated = Db.update('MeetingRoomReservations', mtg.id, { status: 'Cancelled' });
    return { meeting: updated };
  }

  function listInvoices(params, ctx) {
    let rows = Db.all('CoworkInvoices') || [];
    if (params && params.memberId) {
      rows = rows.filter(r => r.memberId === params.memberId);
    }
    if (params && params.paymentStatus) {
      rows = rows.filter(r => r.paymentStatus === params.paymentStatus);
    }
    return { invoices: rows };
  }

  function createInvoice(params, ctx) {
    if (!params) throw new AppError('BAD_REQUEST', 'Invoice payload is required.');
    if (!params.memberId) throw new AppError('BAD_REQUEST', 'Member selection is required.');

    const member = Db.get('MemberCompanies', params.memberId);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + params.memberId);

    const id = nextYearSeq_('INV', 'INV-');
    const deskRent = Number(params.deskRentalAmount || 18000);
    const meetingAddon = Number(params.meetingRoomAddonAmount || 0);
    const cafePrinting = Number(params.printingCafeteriaAmount || 0);
    const subtotal = deskRent + meetingAddon + cafePrinting;
    const gstAmount = Math.round(subtotal * 0.18);
    const grossTotalAmount = subtotal + gstAmount;

    const record = {
      id,
      memberId: member.id,
      billingMonth: params.billingMonth || todayStr_().slice(0, 7),
      deskRentalAmount: deskRent,
      meetingRoomAddonAmount: meetingAddon,
      printingCafeteriaAmount: cafePrinting,
      subtotalAmount: subtotal,
      gstAmount,
      grossTotalAmount,
      paymentStatus: params.paymentStatus || 'Generated',
      paymentDate: ''
    };

    Db.create('CoworkInvoices', record);
    return { invoice: record };
  }

  function updateInvoiceStatus(params, ctx) {
    if (!params || !params.id) throw new AppError('BAD_REQUEST', 'Invoice id is required.');
    const inv = Db.get('CoworkInvoices', params.id);
    if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found: ' + params.id);

    const updates = {};
    if (params.paymentStatus) updates.paymentStatus = params.paymentStatus;
    if (params.paymentStatus === 'Paid in Full') {
      updates.paymentDate = todayStr_();
    }

    const updated = Db.update('CoworkInvoices', inv.id, updates);
    return { invoice: updated };
  }

  function getWhatsAppTemplates(params, ctx) {
    if (!params || !params.memberId) throw new AppError('BAD_REQUEST', 'Member id is required.');
    const member = Db.get('MemberCompanies', params.memberId);
    if (!member) throw new AppError('NOT_FOUND', 'Member not found: ' + params.memberId);

    const cleanPhone = String(member.contactPhone || '').replace(/[^0-9]/g, '');
    const phone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
    const wifiSSID = getSetting_('WIFI_SSID', 'AKcelerate-Guest');
    const wifiKey = getSetting_('WIFI_DEFAULT_KEY', 'Cowork@2026');

    // Template 1: Meeting Room Confirmation & WiFi
    const tMeeting = {
      title: 'Meeting Room Confirmation & WiFi Passcode',
      text: 'Hello ' + member.primaryContact + ', your conference room reservation at AKcelerateHQ Coworking is confirmed! High-speed WiFi SSID: ' + wifiSSID + ' | Passkey: ' + wifiKey + '. Projector, whiteboard, and beverage station are ready.'
    };

    // Template 2: Monthly Member Dues Demand & GST
    const tInvoice = {
      title: 'Monthly Workspace Membership Invoice',
      text: 'Dear ' + member.primaryContact + ', monthly workspace membership invoice for ' + member.companyName + ' (' + member.id + ') is ready. Total with 18% GST statement attached. Please process payment to renew hot desk and private cabin access.'
    };

    // Template 3: Day Pass & Visitor Welcome
    const tDayPass = {
      title: 'Coworking Day Pass Welcome Notice',
      text: 'Welcome to AKcelerateHQ Coworking, ' + member.primaryContact + '! Your Day Pass access is confirmed. High-speed WiFi: ' + wifiSSID + ' (Key: ' + wifiKey + '). Enjoy complimentary cafeteria coffee and dedicated ergonomic desks. Have a productive day!'
    };

    return {
      phone,
      templates: {
        meetingConfirm: { ...tMeeting, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tMeeting.text) },
        invoiceDemand: { ...tInvoice, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tInvoice.text) },
        dayPassWelcome: { ...tDayPass, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(tDayPass.text) }
      }
    };
  }

  function seedSampleData(params, ctx) {
    requireOwnerOrAdmin_();

    // 1. Desk Inventory
    const sampleDesks = [
      {
        id: 'DSK-001',
        deskNumber: 'Hot Desk Bay A-01 to A-08',
        deskType: 'Hot Desk',
        floorZone: 'Ground Floor Open Bay',
        dailyPassRate: 450,
        monthlyRetainerRate: 6500,
        hourlyMeetingRate: 0,
        amenities: 'Ergonomic Mesh Chair, Dual Power Outlets, High-speed WiFi',
        status: 'Available'
      },
      {
        id: 'DSK-002',
        deskNumber: 'Dedicated Desk D-14',
        deskType: 'Dedicated Desk',
        floorZone: '1st Floor Focus Zone',
        dailyPassRate: 600,
        monthlyRetainerRate: 9500,
        hourlyMeetingRate: 0,
        amenities: 'Lockable Pedestal, Dual 27-inch Monitors, Ergonomic Chair',
        status: 'Occupied / Reserved'
      },
      {
        id: 'DSK-003',
        deskNumber: 'Executive Cabin C-04 (6-Seater)',
        deskType: 'Private Cabin',
        floorZone: '2nd Floor Corner Suite',
        dailyPassRate: 0,
        monthlyRetainerRate: 54000,
        hourlyMeetingRate: 0,
        amenities: 'Soundproof Glass Partition, Private Whiteboard, LAN Switch',
        status: 'Occupied / Reserved'
      },
      {
        id: 'DSK-004',
        deskNumber: 'Boardroom B-1 (12-Seater 4K AV)',
        deskType: 'Meeting Room',
        floorZone: 'Ground Floor Reception Bay',
        dailyPassRate: 0,
        monthlyRetainerRate: 0,
        hourlyMeetingRate: 1200,
        amenities: '4K Display, Conference Mic, Video Camera, Glass Whiteboard',
        status: 'Available'
      }
    ];

    for (const d of sampleDesks) {
      Db.create('DeskInventory', d);
    }

    // 2. Member Companies
    const sampleMembers = [
      {
        id: 'MBR-001',
        companyName: 'ZeptoLogix AI Solutions Pvt Ltd',
        brandName: 'ZeptoLogix AI',
        primaryContact: 'Rohan Deshmukh',
        contactPhone: '+91 55500 00101',
        contactEmail: 'rohan.deshmukh@example.com',
        gstin: '27AABCZ1234F1Z8',
        planType: 'Private Cabin Lease',
        activeDesksCount: 6,
        securityDepositAmount: 108000,
        joinDate: '2025-10-01',
        status: 'Active Member'
      },
      {
        id: 'MBR-002',
        companyName: 'FinNova Wealth Advisors LLP',
        brandName: 'FinNova Wealth',
        primaryContact: 'Neha Singhania',
        contactPhone: '+91 55500 00102',
        contactEmail: 'neha.singhania@example.org',
        gstin: '27AAECF5566G1Z2',
        planType: 'Dedicated Team Desk',
        activeDesksCount: 3,
        securityDepositAmount: 28500,
        joinDate: '2026-01-15',
        status: 'Active Member'
      }
    ];

    for (const m of sampleMembers) {
      Db.create('MemberCompanies', m);
    }

    // 3. Desk Bookings
    const sampleBookings = [
      {
        id: 'BKG-2026-03-001',
        bookingDate: '2026-03-14',
        memberId: 'MBR-001',
        deskId: 'DSK-003',
        bookingType: 'Monthly Lease',
        startTime: '08:00',
        endTime: '22:00',
        visitorName: 'ZeptoLogix Core Team',
        paymentStatus: 'Billed to Monthly Ledger',
        bookingStatus: 'Checked In'
      },
      {
        id: 'BKG-2026-03-002',
        bookingDate: '2026-03-14',
        memberId: 'MBR-002',
        deskId: 'DSK-002',
        bookingType: 'Monthly Lease',
        startTime: '09:00',
        endTime: '19:00',
        visitorName: 'Neha Singhania',
        paymentStatus: 'Billed to Monthly Ledger',
        bookingStatus: 'Confirmed'
      }
    ];

    for (const b of sampleBookings) {
      Db.create('DeskBookings', b);
    }

    // 4. Meeting Room Reservations
    const sampleMeetings = [
      {
        id: 'MTG-2026-03-001',
        reservationDate: todayStr_(),
        deskId: 'DSK-004',
        memberId: 'MBR-001',
        meetingTitle: 'Series A Venture Pitch with PeakXV',
        timeSlot: '14:00 - 16:00',
        durationHours: 2,
        creditsUsed: 2,
        amountCharged: 2400,
        status: 'Booked'
      }
    ];

    for (const mtg of sampleMeetings) {
      Db.create('MeetingRoomReservations', mtg);
    }

    // 5. Invoices
    const sampleInvoices = [
      {
        id: 'INV-2026-03-001',
        memberId: 'MBR-001',
        billingMonth: '2026-03',
        deskRentalAmount: 54000,
        meetingRoomAddonAmount: 2400,
        printingCafeteriaAmount: 1600,
        subtotalAmount: 58000,
        gstAmount: 10440,
        grossTotalAmount: 68440,
        paymentStatus: 'Paid in Full',
        paymentDate: '2026-03-05'
      }
    ];

    for (const inv of sampleInvoices) {
      Db.create('CoworkInvoices', inv);
    }

    return { ok: true, seeded: true };
  }

  return {
    getDashboard,
    listDesks,
    createDesk,
    updateDeskStatus,
    listMembers,
    getMember,
    createMember,
    updateMemberStatus,
    listBookings,
    createBooking,
    updateBookingStatus,
    listMeetings,
    createMeetingReservation,
    cancelMeetingReservation,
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
  DeskInventory: {
    sheet: 'DeskInventory',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      deskNumber: { type: 'string', required: true },
      deskType: { type: 'string', required: true },
      floorZone: { type: 'string' },
      dailyPassRate: { type: 'number' },
      monthlyRetainerRate: { type: 'number' },
      hourlyMeetingRate: { type: 'number' },
      amenities: { type: 'string' },
      status: { type: 'string' }
    }
  },
  MemberCompanies: {
    sheet: 'MemberCompanies',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      companyName: { type: 'string', required: true },
      brandName: { type: 'string' },
      primaryContact: { type: 'string', required: true },
      contactPhone: { type: 'string', required: true },
      contactEmail: { type: 'string' },
      gstin: { type: 'string' },
      planType: { type: 'string' },
      activeDesksCount: { type: 'number' },
      securityDepositAmount: { type: 'number' },
      joinDate: { type: 'string' },
      status: { type: 'string' }
    }
  },
  DeskBookings: {
    sheet: 'DeskBookings',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      bookingDate: { type: 'string', required: true },
      memberId: { type: 'string', required: true },
      deskId: { type: 'string', required: true },
      bookingType: { type: 'string' },
      startTime: { type: 'string' },
      endTime: { type: 'string' },
      visitorName: { type: 'string' },
      paymentStatus: { type: 'string' },
      bookingStatus: { type: 'string' }
    }
  },
  MeetingRoomReservations: {
    sheet: 'MeetingRoomReservations',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      reservationDate: { type: 'string', required: true },
      deskId: { type: 'string', required: true },
      memberId: { type: 'string', required: true },
      meetingTitle: { type: 'string', required: true },
      timeSlot: { type: 'string', required: true },
      durationHours: { type: 'number' },
      creditsUsed: { type: 'number' },
      amountCharged: { type: 'number' },
      status: { type: 'string' }
    }
  },
  CoworkInvoices: {
    sheet: 'CoworkInvoices',
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true },
      memberId: { type: 'string', required: true },
      billingMonth: { type: 'string', required: true },
      deskRentalAmount: { type: 'number' },
      meetingRoomAddonAmount: { type: 'number' },
      printingCafeteriaAmount: { type: 'number' },
      subtotalAmount: { type: 'number' },
      gstAmount: { type: 'number' },
      grossTotalAmount: { type: 'number' },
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
  'dashboard.get': { role: 'viewer', handler: (p, ctx) => CoworkingModule.getDashboard(p, ctx) },
  'desks.list': { role: 'viewer', handler: (p, ctx) => CoworkingModule.listDesks(p, ctx) },
  'desks.create': { role: 'editor', handler: (p, ctx) => CoworkingModule.createDesk(p, ctx) },
  'desks.updateStatus': { role: 'editor', handler: (p, ctx) => CoworkingModule.updateDeskStatus(p, ctx) },
  'members.list': { role: 'viewer', handler: (p, ctx) => CoworkingModule.listMembers(p, ctx) },
  'members.get': { role: 'viewer', handler: (p, ctx) => CoworkingModule.getMember(p, ctx) },
  'members.create': { role: 'editor', handler: (p, ctx) => CoworkingModule.createMember(p, ctx) },
  'members.updateStatus': { role: 'editor', handler: (p, ctx) => CoworkingModule.updateMemberStatus(p, ctx) },
  'bookings.list': { role: 'viewer', handler: (p, ctx) => CoworkingModule.listBookings(p, ctx) },
  'bookings.create': { role: 'editor', handler: (p, ctx) => CoworkingModule.createBooking(p, ctx) },
  'bookings.updateStatus': { role: 'editor', handler: (p, ctx) => CoworkingModule.updateBookingStatus(p, ctx) },
  'meetings.list': { role: 'viewer', handler: (p, ctx) => CoworkingModule.listMeetings(p, ctx) },
  'meetings.create': { role: 'editor', handler: (p, ctx) => CoworkingModule.createMeetingReservation(p, ctx) },
  'meetings.cancel': { role: 'editor', handler: (p, ctx) => CoworkingModule.cancelMeetingReservation(p, ctx) },
  'invoices.list': { role: 'viewer', handler: (p, ctx) => CoworkingModule.listInvoices(p, ctx) },
  'invoices.create': { role: 'editor', handler: (p, ctx) => CoworkingModule.createInvoice(p, ctx) },
  'invoices.updateStatus': { role: 'editor', handler: (p, ctx) => CoworkingModule.updateInvoiceStatus(p, ctx) },
  'whatsapp.getTemplates': { role: 'viewer', handler: (p, ctx) => CoworkingModule.getWhatsAppTemplates(p, ctx) },
  'admin.seed': { role: 'admin', handler: (p, ctx) => CoworkingModule.seedSampleData(p, ctx) }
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
  return CoworkingModule.seedSampleData({}, ctx);
}

function coworkDailyDigest_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    console.warn('Could not acquire lock for coworking daily digest');
    return;
  }
  try {
    const digestEmail = getSetting_('DIGEST_EMAIL', '') || effectiveEmail_();
    if (!digestEmail) {
      console.log('No recipient email configured for coworking daily digest');
      return;
    }

    const desks = Db.all('DeskInventory') || [];
    const members = Db.all('MemberCompanies') || [];
    const meetings = Db.all('MeetingRoomReservations') || [];

    const totalDesks = desks.length;
    const occupiedDesks = desks.filter(d => d.status === 'Occupied / Reserved').length;
    const occupancyRate = totalDesks > 0 ? Math.round((occupiedDesks / totalDesks) * 100) : 0;
    const activeMembers = members.filter(m => m.status === 'Active Member').length;
    const today = (new Date()).toISOString().slice(0, 10);
    const todayMeetings = meetings.filter(m => m.reservationDate === today && m.status !== 'Cancelled').length;

    const subject = '🏢 Coworking Operations & Desk Booking Digest - ' + (new Date()).toLocaleDateString('en-IN');
    const body = 'Good Morning Operations Team,\\n\\n' +
      'Here is your executive Coworking Hub & Space Utilization Briefing:\\n\\n' +
      '• Active Workspace Occupancy: ' + occupancyRate + '% (' + occupiedDesks + '/' + totalDesks + ' Desks Occupied)\\n' +
      '• Retained Member Companies: ' + activeMembers + '\\n' +
      '• Scheduled Meeting Room Sessions Today: ' + todayMeetings + '\\n\\n' +
      'Review real-time hot desk check-ins, visitor day passes, and invoice dues in your Coworking Desk.\\n\\n' +
      'Best regards,\\n' + APP.NAME;

    MailApp.sendEmail(digestEmail, subject, body);
    console.log('Coworking daily digest dispatched to: ' + digestEmail);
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

  content += '\n' + appSpecificModule + '\n' + setupAndRouter;

  const targetFile = path.join(APP_ROOT, 'src/Code.gs');
  fs.writeFileSync(targetFile, content, 'utf8');
  console.log(`Successfully compiled ${targetFile} (${Math.round(content.length / 1024)} KB)`);
}

build();
