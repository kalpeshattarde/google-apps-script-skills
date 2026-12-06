/**
 * Clinic Patient & Prescription Manager (Day 8 Sharable Template)
 * Electronic Medical Records (EMR), vital signs tracking with BMI/BP evaluation,
 * formulary management, and digital prescription generator.
 *
 * Health data. WHO CAN USE IT — checked on the server for every call:
 * - someone running the script as themselves: the owner (in-sheet panel or the web app), or an editor
 *   of the spreadsheet in the in-sheet panel (they can already open the sheet);
 * - on a web app that runs as the owner, only the Google accounts listed in the Script Property
 *   CLINIC_STAFF (comma-separated emails). Everyone else, including anonymous visitors, is refused.
 * All data functions end with "_" (not callable with google.script.run); the page uses api().
 *
 * Records hold only what the clinician entered: an empty vital stays empty (never a "normal" value),
 * BMI and blood-pressure categories are adult screening aids (patients under 18 get none), and a
 * dispensing quantity is calculated only for known frequency codes — otherwise the clinician enters it.
 * Dates are in the script time zone (appsscript.json). Ids come from counters under the script lock.
 *
 * Script Properties: CLINIC_STAFF (optional, emails), SPREADSHEET_ID (pinned at setup),
 * CLINIC_SEQ_PT / CLINIC_SEQ_VST / CLINIC_SEQ_RX (id counters, set by the app).
 */

var SHEETS = {
  Patients: ['id', 'name', 'age', 'gender', 'phone', 'email', 'bloodGroup', 'allergies', 'medicalHistory', 'createdAt'],
  Medicines: ['id', 'brandName', 'genericName', 'form', 'strength', 'defaultDosage', 'stock', 'instructions'],
  Visits: ['id', 'patientId', 'visitDate', 'doctorName', 'chiefComplaint', 'bp', 'pulse', 'tempF', 'weightKg', 'heightCm', 'bmi', 'diagnosis', 'prescriptionId', 'followUpDate', 'createdAt'],
  Prescriptions: ['id', 'patientId', 'visitId', 'date', 'doctorName', 'itemsJson', 'advice', 'followUpDate', 'createdAt']
};
var GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];

function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('🩺 Clinic Manager')
    .addItem('Open Clinic Portal', 'openAppPanel')
    .addItem('Operations Manual', 'openUserGuideModal')
    .addSeparator()
    .addItem('1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addToUi();
}

function doGet(e) {
  var page = e && e.parameter && e.parameter.page;
  if (page === 'setup' || page === 'manual') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Clinic Manager Operations Manual')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  // HtmlService ignores a viewport tag inside the file; without this, phones get a 980 px layout.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Clinic Patient & Prescription Manager')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    var raw = e && e.postData ? e.postData.contents : '';
    var data = raw ? JSON.parse(raw) : {};
    var res = api(String(data.action || ''), data.payload || {});
    return ContentService.createTextOutput(JSON.stringify(res))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(1000)
    .setHeight(700)
    .setTitle('Clinic EMR & Prescription Portal');
  SpreadsheetApp.getUi().showModalDialog(html, 'Clinic EMR & Prescription Portal');
}

function openUserGuideModal() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(900)
    .setHeight(650)
    .setTitle('Clinic Operations Manual');
  SpreadsheetApp.getUi().showModalDialog(html, 'Clinic Operations Manual');
}

/**
 * Universal RPC Dispatcher (the page's only server entry point). Every action needs clinic access.
 */
function api(action, payload) {
  payload = payload || {};
  if (!isClinicUser_()) {
    return { status: 'error', code: 'FORBIDDEN', message: 'This clinic app is for clinic staff. Ask the owner to add your Google account to CLINIC_STAFF, or open it from the spreadsheet menu.' };
  }
  try {
    switch (action) {
      case 'clinic.patients':
        return { status: 'success', data: getPatientsList_(payload.query) };
      case 'clinic.savePatient':
        return savePatient_(payload);
      case 'clinic.medicines':
        return { status: 'success', data: getMedicinesList_(payload.query) };
      case 'clinic.patientHistory':
        return getPatientHistory_(payload.patientId);
      case 'clinic.previewRx':
        return previewRx_(payload);
      case 'clinic.saveVisitAndRx':
        return saveVisitAndRx_(payload);
      case 'clinic.kpis':
        return { status: 'success', data: getClinicKpis_() };
      default:
        return { status: 'error', message: 'Unknown action: ' + action };
    }
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

/** Running as yourself (owner, or a sheet editor in the panel), or listed in CLINIC_STAFF. */
function isClinicUser_() {
  var active = '', effective = '';
  try { active = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { active = ''; }
  try { effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { effective = ''; }
  if (!active) return false;
  if (active === effective) return true;
  var staff = String(PropertiesService.getScriptProperties().getProperty('CLINIC_STAFF') || '').toLowerCase().split(',').map(function (s) { return s.trim(); });
  return staff.indexOf(active) !== -1;
}

/**
 * 1-Click Master Auto-Setup (sample patients and medicines are fictional; delete them before real use).
 */
function autoSetupAllAtOnce() {
  if (!isClinicUser_()) return { status: 'error', code: 'FORBIDDEN', message: 'Run the setup from the spreadsheet menu.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = Session.getScriptTimeZone();
  var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var inAWeek = Utilities.formatDate(new Date(Date.now() + 7 * 86400000), tz, 'yyyy-MM-dd');
  var nowIso = new Date().toISOString();
  var samples = {
    Patients: [
      ['PT-0001', 'Arthur Dent (sample)', 38, 'Male', '+15550000001', 'arthur@example.com', 'O+', 'Penicillin', 'Mild Asthma', nowIso],
      ['PT-0002', 'Trillian Astra (sample)', 32, 'Female', '+15550000002', 'trillian@example.com', 'A-', 'None known', 'None', nowIso]
    ],
    Medicines: [
      ['MED-01', 'Amoxil', 'Amoxicillin', 'Capsule', '500mg', '1-0-1', 120, 'Take after meals'],
      ['MED-02', 'Panadol', 'Paracetamol', 'Tablet', '650mg', '1-0-1', 300, 'For fever or body ache as directed'],
      ['MED-03', 'Zyrtec', 'Cetirizine', 'Tablet', '10mg', '0-0-1', 150, 'Take 1 tablet at bedtime'],
      ['MED-04', 'Prilosec', 'Omeprazole', 'Capsule', '20mg', '1-0-0', 200, 'Take 30 minutes before breakfast']
    ],
    Visits: [
      ['VST-0001', 'PT-0001', today, 'Dr. Sample', 'Persistent dry cough and fever (sample)', '125/82', 76, 100.4, 78, 178, 24.6, 'Sample visit', 'RX-0001', inAWeek, nowIso]
    ],
    Prescriptions: [
      ['RX-0001', 'PT-0001', 'VST-0001', today, 'Dr. Sample', JSON.stringify([
        { medicine: 'Amoxicillin 500mg', dosage: '1-0-1', days: 5, totalQty: 10, quantitySource: 'calculated', instructions: 'After food' }
      ]), 'Sample prescription.', inAWeek, nowIso]
    ]
  };
  // Plain text (@) keeps ids, phone numbers, dates and "125/82" exactly as written.
  var textColumns = { Patients: ['id', 'phone'], Medicines: ['id', 'strength', 'defaultDosage'], Visits: ['id', 'patientId', 'visitDate', 'bp', 'prescriptionId', 'followUpDate'], Prescriptions: ['id', 'patientId', 'visitId', 'date', 'followUpDate'] };

  Object.keys(SHEETS).forEach(function (name) {
    var headers = SHEETS[name];
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#f1f5f9');
      textColumns[name].forEach(function (col) {
        sheet.getRange(2, headers.indexOf(col) + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
      });
      sheet.getRange(2, 1, samples[name].length, headers.length).setValues(samples[name]);
    }
  });

  // Counters continue after the highest id already in each sheet.
  var props = PropertiesService.getScriptProperties();
  [['Patients', 'PT'], ['Visits', 'VST'], ['Prescriptions', 'RX']].forEach(function (pair) {
    var highest = readRows_(pair[0]).reduce(function (max, r) {
      var m = /-(\d+)$/.exec(String(r.id || ''));
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, parseInt(props.getProperty('CLINIC_SEQ_' + pair[1]), 10) || 0);
    props.setProperty('CLINIC_SEQ_' + pair[1], String(highest));
  });
  props.setProperty('SPREADSHEET_ID', ss.getId());

  return { status: 'success', message: 'Clinic Manager database initialized successfully.' };
}

/**
 * Registered patients, optionally filtered by id, name or phone.
 */
function getPatientsList_(query) {
  var q = String(query || '').toLowerCase().trim();
  return readRows_('Patients').filter(function (r) {
    return r.id && (!q || String(r.id).toLowerCase().indexOf(q) > -1 || String(r.name).toLowerCase().indexOf(q) > -1 || String(r.phone).indexOf(q) > -1);
  }).map(publicPatient_);
}

function publicPatient_(r) {
  return {
    id: String(r.id), name: String(r.name), age: r.age === '' ? '' : Number(r.age), gender: String(r.gender),
    phone: String(r.phone), email: String(r.email), bloodGroup: String(r.bloodGroup), allergies: String(r.allergies),
    medicalHistory: String(r.medicalHistory), createdAt: String(r.createdAt)
  };
}

/**
 * Registers a patient, or updates one that exists (an unknown id is refused, never created).
 */
function savePatient_(payload) {
  var p = payload || {};
  var name = clip_(p.name, 120);
  var phone = clip_(p.phone, 30);
  if (!name || !phone) return { status: 'error', message: 'Patient name and phone number are required.' };
  var age = '';
  if (p.age !== undefined && p.age !== null && String(p.age).trim() !== '') {
    age = Number(p.age);
    if (!(age >= 0 && age <= 130) || Math.floor(age) !== age) return { status: 'error', message: 'Age must be a whole number of years (0–130), or left empty.' };
  }
  var email = clip_(p.email, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { status: 'error', message: 'Enter a valid email address, or leave it empty.' };
  var gender = GENDERS.indexOf(p.gender) !== -1 ? p.gender : 'Prefer not to say';

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Patients');
    if (!sheet) return { status: 'error', message: 'Run the 1-Click Master Auto-Setup first.' };
    var id = clip_(p.id, 40);
    var rowIndex = -1;
    if (id) {
      var rows = readRows_('Patients');
      for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === id) { rowIndex = i + 2; break; }
      if (rowIndex === -1) return { status: 'error', message: 'No patient with id ' + id + '. Leave the id empty to register a new patient.' };
    } else {
      id = ClinicService.formatId('PT', nextSequence_('CLINIC_SEQ_PT'));
    }
    var row = [id, sanitize_(name), age, gender, sanitize_(phone), sanitize_(email), sanitize_(clip_(p.bloodGroup, 10)),
      sanitize_(clip_(p.allergies, 500)), sanitize_(clip_(p.medicalHistory, 2000)), new Date().toISOString()];
    if (rowIndex === -1) sheet.appendRow(row);
    else sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
    return { status: 'success', message: 'Patient saved.', patientId: id };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Medicine formulary.
 */
function getMedicinesList_(query) {
  var q = String(query || '').toLowerCase().trim();
  return readRows_('Medicines').filter(function (r) {
    return r.id && (!q || String(r.brandName).toLowerCase().indexOf(q) > -1 || String(r.genericName).toLowerCase().indexOf(q) > -1);
  }).map(function (r) {
    return { id: String(r.id), brandName: String(r.brandName), genericName: String(r.genericName), form: String(r.form), strength: String(r.strength), defaultDosage: String(r.defaultDosage), stock: Number(r.stock) || 0, instructions: String(r.instructions) };
  });
}

/**
 * A patient's visits and prescriptions, newest first.
 */
function getPatientHistory_(patientId) {
  var id = String(patientId || '');
  var patient = readRows_('Patients').filter(function (r) { return String(r.id) === id; })[0];
  if (!patient) return { status: 'error', message: 'Patient not found.' };
  var visits = readRows_('Visits').filter(function (r) { return String(r.patientId) === id; }).map(function (r) {
    return {
      id: String(r.id), visitDate: cellDate_(r.visitDate), doctorName: String(r.doctorName), chiefComplaint: String(r.chiefComplaint),
      bp: String(r.bp), pulse: num_(r.pulse), tempF: num_(r.tempF), weightKg: num_(r.weightKg), heightCm: num_(r.heightCm), bmi: num_(r.bmi),
      diagnosis: String(r.diagnosis), prescriptionId: String(r.prescriptionId), followUpDate: cellDate_(r.followUpDate)
    };
  });
  var prescriptions = readRows_('Prescriptions').filter(function (r) { return String(r.patientId) === id; }).map(function (r) {
    var items = [];
    try { items = JSON.parse(String(r.itemsJson)); } catch (e) { items = []; }
    return { id: String(r.id), visitId: String(r.visitId), date: cellDate_(r.date), doctorName: String(r.doctorName), items: items, advice: String(r.advice), followUpDate: cellDate_(r.followUpDate) };
  });
  visits.sort(function (a, b) { return a.visitDate < b.visitDate ? 1 : -1; });
  return { status: 'success', data: { patient: publicPatient_(patient), visits: visits, prescriptions: prescriptions } };
}

/**
 * Checks prescription lines and calculates quantities without saving (the page shows the result first).
 */
function previewRx_(payload) {
  var checked = checkRxItems_((payload || {}).items);
  return checked.errors.length
    ? { status: 'error', message: checked.errors.join(' '), errors: checked.errors, items: checked.items }
    : { status: 'success', items: checked.items };
}

/**
 * Validates prescription lines. A quantity is calculated for known frequency codes; for anything else
 * the clinician must enter it. Returns cleaned lines and a list of problems.
 */
function checkRxItems_(rawItems) {
  var items = [];
  var errors = [];
  (Array.isArray(rawItems) ? rawItems : []).forEach(function (raw, i) {
    var line = 'Line ' + (i + 1) + ': ';
    var medicine = clip_(raw && raw.medicine, 120);
    var dosage = clip_(raw && raw.dosage, 20);
    var days = Number(raw && raw.days);
    if (!medicine) { errors.push(line + 'choose a medicine.'); return; }
    if (!dosage) { errors.push(line + 'enter how often (for example 1-0-1, BD, TDS).'); return; }
    if (!(days >= 1 && days <= 365) || Math.floor(days) !== days) { errors.push(line + 'enter the number of days (1–365).'); return; }
    var calculated = ClinicService.calculateTotalQuantity(dosage, days);
    var entered = raw && raw.totalQty !== undefined && raw.totalQty !== null && String(raw.totalQty).trim() !== '' ? Number(raw.totalQty) : null;
    if (entered !== null && (!(entered >= 1 && entered <= 10000) || Math.floor(entered) !== entered)) { errors.push(line + 'the quantity must be a whole number of units.'); return; }
    var qty, source;
    if (calculated !== null && (entered === null || entered === calculated)) { qty = calculated; source = 'calculated'; }
    else if (entered !== null) { qty = entered; source = 'entered'; }
    else { errors.push(line + '"' + dosage + '" is not a frequency the calculator knows — enter the quantity to dispense.'); return; }
    items.push({ medicine: medicine, dosage: dosage, days: days, totalQty: qty, quantitySource: source, instructions: clip_(raw && raw.instructions, 300) });
  });
  if (!items.length && !errors.length) errors.push('Add at least one medicine, or save the visit without a prescription.');
  return { items: items, errors: errors };
}

/**
 * Saves a consultation (and its prescription when lines are given) under the script lock.
 * Vitals that were not entered stay empty; BMI and BP categories only for patients 18 or older.
 */
function saveVisitAndRx_(payload) {
  var p = payload || {};
  var diagnosis = clip_(p.diagnosis, 500);
  if (!p.patientId || !diagnosis) return { status: 'error', message: 'Patient and diagnosis are required.' };

  var vitals = checkVitals_(p);
  if (vitals.error) return { status: 'error', message: vitals.error };
  var hasItems = Array.isArray(p.items) && p.items.length > 0;
  var rx = hasItems ? checkRxItems_(p.items) : { items: [], errors: [] };
  if (rx.errors.length) return { status: 'error', message: rx.errors.join(' '), errors: rx.errors };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var patient = readRows_('Patients').filter(function (r) { return String(r.id) === String(p.patientId); })[0];
    if (!patient) return { status: 'error', message: 'Patient not found.' };
    var adult = patient.age !== '' && Number(patient.age) >= 18;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tz = Session.getScriptTimeZone();
    var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    var nowIso = new Date().toISOString();
    var visitId = ClinicService.formatId('VST', nextSequence_('CLINIC_SEQ_VST'));
    var rxId = hasItems ? ClinicService.formatId('RX', nextSequence_('CLINIC_SEQ_RX')) : '';
    var bmi = vitals.weightKg !== '' && vitals.heightCm !== '' ? ClinicService.calculateBmi(vitals.weightKg, vitals.heightCm) : { bmi: 0, category: 'Unknown' };
    var followUp = /^\d{4}-\d{2}-\d{2}$/.test(String(p.followUpDate || '')) ? String(p.followUpDate) : '';
    var doctor = sanitize_(clip_(p.doctorName, 120));

    ss.getSheetByName('Visits').appendRow([
      visitId, String(patient.id), today, doctor, sanitize_(clip_(p.chiefComplaint, 500)), vitals.bp,
      vitals.pulse, vitals.tempF, vitals.weightKg, vitals.heightCm, bmi.bmi || '', sanitize_(diagnosis), rxId, followUp, nowIso
    ]);
    if (hasItems) {
      ss.getSheetByName('Prescriptions').appendRow([
        rxId, String(patient.id), visitId, today, doctor, JSON.stringify(rx.items), sanitize_(clip_(p.advice, 1000)), followUp, nowIso
      ]);
    }

    return {
      status: 'success',
      message: hasItems ? 'Consultation and prescription saved.' : 'Consultation saved (no prescription).',
      visitId: visitId,
      prescriptionId: rxId,
      items: rx.items,
      bmi: bmi.bmi || null,
      bmiCategory: adult && bmi.bmi ? bmi.category : null,
      bpCategory: adult && vitals.bp ? ClinicService.classifyBloodPressure(vitals.sys, vitals.dia) : null,
      categoriesNote: adult ? 'Adult screening categories (WHO BMI; ACC/AHA blood pressure as tabulated by CDC), not a diagnosis.' : 'No BMI or blood-pressure category: the patient is under 18 or their age is not recorded.'
    };
  } finally {
    lock.releaseLock();
  }
}

/** Vitals as entered: '' when empty; an error message when a value is outside a plausible range. */
function checkVitals_(p) {
  var out = { bp: '', sys: null, dia: null, pulse: '', tempF: '', weightKg: '', heightCm: '' };
  var bp = String(p.bp === undefined || p.bp === null ? '' : p.bp).trim();
  if (bp) {
    var m = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(bp);
    if (!m) return { error: 'Blood pressure: write it as systolic/diastolic, for example 128/84.' };
    out.sys = parseInt(m[1], 10); out.dia = parseInt(m[2], 10);
    if (ClinicService.classifyBloodPressure(out.sys, out.dia) === 'Check Reading') return { error: 'Blood pressure ' + bp + ' looks wrong (systolic 50–300, diastolic 20–200, systolic above diastolic). Please re-check.' };
    out.bp = out.sys + '/' + out.dia;
  }
  var ranges = { pulse: [20, 250, 'Pulse (beats per minute)'], tempF: [86, 113, 'Temperature (°F)'], weightKg: [1, 500, 'Weight (kg)'], heightCm: [30, 280, 'Height (cm)'] };
  for (var k in ranges) {
    var raw = p[k];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    var v = Number(raw);
    if (!(v >= ranges[k][0] && v <= ranges[k][1])) return { error: ranges[k][2] + ' must be between ' + ranges[k][0] + ' and ' + ranges[k][1] + ', or left empty.' };
    out[k] = v;
  }
  return out;
}

/**
 * Overview counts.
 */
function getClinicKpis_() {
  return { totalPatients: readRows_('Patients').length, totalVisits: readRows_('Visits').length, totalMedicines: readRows_('Medicines').length };
}

// ------------------------------------------------------------- helpers

function readRows_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var headers = SHEETS[name];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues().map(function (r) {
    var o = {};
    headers.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  }).filter(function (o) { return String(o.id || '') !== ''; });
}

/** Next number of a counter in Script Properties; call only while holding the script lock. */
function nextSequence_(key) {
  var props = PropertiesService.getScriptProperties();
  var next = (parseInt(props.getProperty(key), 10) || 0) + 1;
  props.setProperty(key, String(next));
  return next;
}

/** "2026-11-20" from a text cell, or from a date cell Sheets created from typed text. */
function cellDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v === null || v === undefined ? '' : v);
}

function num_(v) {
  return v === '' || v === null || v === undefined ? '' : Number(v);
}

function clip_(v, max) {
  return String(v === null || v === undefined ? '' : v).trim().slice(0, max);
}

/** Text is stored as text: a leading = + - @ would make Sheets run a formula. */
function sanitize_(val) {
  var s = String(val === null || val === undefined ? '' : val);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
