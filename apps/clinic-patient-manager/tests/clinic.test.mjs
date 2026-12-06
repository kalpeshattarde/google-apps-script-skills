// Domain unit tests for AKcelerateHQ Clinic & Patient Appointment Manager
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'owner@example.com') {
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData sets up clinic records, doctors, appointments, and vitals', () => {
  const { run } = setupApp();
  const seeded = run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");
  assert.equal(seeded.doctors, 3, 'seeded 3 doctors');
  assert.equal(seeded.patients, 3, 'seeded 3 patients');
  assert.equal(seeded.appointments, 3, 'seeded 3 appointments');

  // Verify dashboard returns populated metrics
  const dash = run("api('clinic.dashboard', {}).data");
  assert.ok(dash.todayAppointmentsCount >= 3, 'has today appointments');
  assert.ok(dash.activeDoctorsCount >= 3, 'has active doctors');
  assert.ok(Array.isArray(dash.todayQueue), 'has today queue array');
});

test('patient management: create, search, and update patient medical profiles', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  // Create new patient with allergies
  const createRes = run(`api('clinic.patients.save', {
    name: 'Siddharth Roy',
    phone: '+91 99887 76655',
    age: 42,
    gender: 'Male',
    bloodGroup: 'O+',
    allergies: 'Penicillin, Aspirin',
    chronicConditions: 'Hypertension',
    emergencyContact: '+91 99887 00000 (Spouse)'
  })`);
  assert.equal(createRes.ok, true);
  assert.ok(createRes.data.patientCode.startsWith('PAT-'), 'generated patient code');
  assert.equal(createRes.data.allergies, 'Penicillin, Aspirin');

  // Search patient by name
  const listRes = run(`api('clinic.patients.list', { search: 'Siddharth' })`);
  assert.equal(listRes.ok, true);
  const pRows = listRes.data.rows || listRes.data;
  assert.equal(pRows.length, 1);
  assert.equal(pRows[0].bloodGroup, 'O+');

  // Update patient details
  const updateRes = run(`api('clinic.patients.save', {
    id: '${createRes.data.id}',
    name: 'Siddharth Roy',
    phone: '+91 99887 76655',
    chronicConditions: 'Hypertension, Mild Asthma'
  })`);
  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.chronicConditions, 'Hypertension, Mild Asthma');
});

test('doctor management: create and list doctors with consultation fees and OPD rooms', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  const docRes = run(`api('clinic.doctors.save', {
    name: 'Dr. Vivek Malhotra, MD',
    specialization: 'Cardiologist',
    roomNumber: 'Room 205',
    consultationFee: 1200,
    phone: '+91 98111 22334',
    schedule: 'Mon, Wed, Fri (04:00 PM - 08:00 PM)'
  })`);
  assert.equal(docRes.ok, true);
  assert.equal(docRes.data.consultationFee, 1200);

  const docsRes = run("api('clinic.doctors.list', {}).data");
  const docRows = docsRes.rows || docsRes;
  assert.ok(docRows.some(d => d.specialization === 'Cardiologist'));
});

test('appointment booking allocates sequential tokens and supports 1-click WhatsApp alerts', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  const patientsRes = run("api('clinic.patients.list', {}).data");
  const doctorsRes = run("api('clinic.doctors.list', {}).data");
  const patients = patientsRes.rows || patientsRes;
  const doctors = doctorsRes.rows || doctorsRes;
  assert.ok(patients.length > 0);
  assert.ok(doctors.length > 0);

  const todayStr = run("ClinicModule.today_()");

  // Book appointment
  const bookRes = run(`api('clinic.appointments.book', {
    patientId: '${patients[0].id}',
    doctorId: '${doctors[0].id}',
    appointmentDate: '${todayStr}',
    appointmentTime: '02:00 PM',
    chiefComplaint: 'Post-viral fatigue and dry cough'
  })`);
  assert.equal(bookRes.ok, true);
  assert.ok(bookRes.data.tokenNumber.startsWith('Token #'), 'allocated token number');
  assert.equal(bookRes.data.status, 'Scheduled');

  // WhatsApp appointment confirmation draft
  const waApt = run(`api('clinic.appointments.whatsappReminder', { appointmentId: '${bookRes.data.id}' })`);
  assert.equal(waApt.ok, true);
  assert.ok(waApt.data.message.includes(bookRes.data.tokenNumber), 'WhatsApp message includes token number');
  assert.ok(waApt.data.message.includes(doctors[0].fullName || doctors[0].name), 'includes doctor name');

  // Advance appointment status: Scheduled -> Checked In -> In Consultation -> Completed
  const adv1 = run(`api('clinic.appointments.updateStatus', { appointmentId: '${bookRes.data.id}', status: 'Checked In' })`);
  assert.equal(adv1.data.appointment.status, 'Checked In');

  const adv2 = run(`api('clinic.appointments.updateStatus', { appointmentId: '${bookRes.data.id}', status: 'In Consultation' })`);
  assert.equal(adv2.data.appointment.status, 'In Consultation');
});

test('clinical consultation records vitals, prescription and follow-up date', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  const aptsRes = run("api('clinic.appointments.list', {}).data");
  const apts = aptsRes.rows || aptsRes;
  assert.ok(apts.length > 0);
  const apt = apts[0];

  const todayStr = run("ClinicModule.today_()");
  const followupDate = run(`ClinicModule.addDays_('${todayStr}', 5)`);

  const consultRes = run(`api('clinic.consultations.save', {
    appointmentId: '${apt.id}',
    vitals: {
      bp: '120/80',
      pulse: 74,
      temp: '98.4',
      spo2: 99,
      weight: 70
    },
    symptoms: 'Mild throat irritation for 2 days',
    diagnosis: 'Acute viral pharyngitis',
    prescriptions: [
      { medicine: 'Tab Paracetamol 650mg', dosage: '1-0-1', duration: '3 days', instructions: 'After meals' },
      { medicine: 'Warm saline gargles', dosage: 'TDS', duration: '5 days', instructions: 'Thrice daily' }
    ],
    labTests: 'None required currently',
    advice: 'Adequate hydration, voice rest',
    followUpDate: '${followupDate}'
  })`);
  assert.equal(consultRes.ok, true);
  assert.equal(consultRes.data.diagnosis, 'Acute viral pharyngitis');

  // WhatsApp digital prescription summary draft
  const waRx = run(`api('clinic.consultations.whatsappPrescription', { consultationId: '${consultRes.data.id}' })`);
  assert.equal(waRx.ok, true);
  assert.ok(waRx.data.message.includes('Acute viral pharyngitis'));
  assert.ok(waRx.data.message.includes('Paracetamol'));
});

test('OPD billing creates receipt and generates 1-click WhatsApp receipt draft', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  const patientsRes = run("api('clinic.patients.list', {}).data");
  const doctorsRes = run("api('clinic.doctors.list', {}).data");
  const patients = patientsRes.rows || patientsRes;
  const doctors = doctorsRes.rows || doctorsRes;

  const billRes = run(`api('clinic.billing.save', {
    patientId: '${patients[0].id}',
    doctorId: '${doctors[0].id}',
    consultationFee: 700,
    procedureFee: 250,
    pharmacyFee: 350,
    discount: 100,
    paymentMethod: 'UPI',
    status: 'Paid'
  })`);
  assert.equal(billRes.ok, true);
  assert.equal(billRes.data.netTotal, 1200); // 700 + 250 + 350 - 100 = 1200
  assert.ok(billRes.data.invoiceNumber.startsWith('BILL-'), 'generated bill code');

  // WhatsApp receipt draft
  const waBill = run(`api('clinic.billing.whatsappReceipt', { billId: '${billRes.data.id}' })`);
  assert.equal(waBill.ok, true);
  assert.ok(waBill.data.message.includes(billRes.data.invoiceNumber));
  assert.ok(waBill.data.message.includes('1,200') || waBill.data.message.includes('1200'));
  assert.ok(!/tax invoice/i.test(waBill.data.message), 'a receipt, never a tax invoice: the app works out no GST');
});

test('follow-up radar detects upcoming reviews and drafts WhatsApp reminder', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  const followupsRes = run("api('clinic.followups.list', {})");
  assert.equal(followupsRes.ok, true);
  const fRows = followupsRes.data.rows || followupsRes.data;
  assert.ok(Array.isArray(fRows));

  if (fRows.length > 0) {
    const f = fRows[0];
    const waFollowup = run(`api('clinic.followups.whatsappReminder', { consultationId: '${f.id || f.consultationId}' })`);
    assert.equal(waFollowup.ok, true);
    assert.ok(waFollowup.data.message.includes('reminder') || waFollowup.data.message.includes('review') || waFollowup.data.message.includes('appointment'));
  }
});

test('clinicDailyDigest_ compiles morning briefing and honors lease lock', () => {
  const { run } = setupApp();
  run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");

  // First run: executes successfully
  assert.ok(run("Triggers.specs_().some(s => s.handler === 'clinicDailyDigest' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const r1 = run('clinicDailyDigest_()');
  assert.equal(r1.ok, true);
  assert.equal(r1.sent, 1, 'delivered to the one admin (inbox + e-mail)');

  // Second run on same day (the trigger's public handler): skipped, once a day. Any page visitor can call
  // the public handler, so it returns only the outcome, never patient data.
  const r2 = run('clinicDailyDigest()');
  assert.equal(r2.sent, 0);
  assert.equal(r2.reason, 'already_sent_today');
  assert.deepEqual(Object.keys(r2).sort(), ['reason', 'sent']);
});

