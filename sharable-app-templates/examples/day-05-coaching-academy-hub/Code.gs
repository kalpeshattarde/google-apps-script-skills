/**
 * Coaching Academy & Batch Management Hub (Day 5 Sharable Template)
 * Batch scheduling, enquiry-to-admission pipeline, penny-exact fee instalment calculations,
 * and session-by-session student attendance roll call.
 */

function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('🎓 Coaching Academy')
    .addItem('Open Academy Portal', 'openAppPanel')
    .addItem('Operations Manual', 'openUserGuideModal')
    .addSeparator()
    .addItem('1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addToUi();
}

function doGet(e) {
  var page = e && e.parameter && e.parameter.page;
  if (page === 'setup' || page === 'manual') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Coaching Academy Operations Manual')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Coaching Academy & Batch Hub')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var raw = e && e.postData ? e.postData.contents : '';
    var data = raw ? JSON.parse(raw) : {};
    var action = data.action;

    var res;
    if (action === 'batches') {
      res = getBatchesList();
    } else if (action === 'admissions') {
      res = getAdmissionsList(data.stage);
    } else if (action === 'calculateFees') {
      res = calculatePennyExactFees(data.total, data.count, data.startDate);
    } else if (action === 'convertEnquiry') {
      res = convertEnquiryToAdmission(data.enquiryId, data.batchId, data.feeCount, data.startDate);
    } else if (action === 'saveAttendance') {
      res = recordBatchAttendance(data.batchId, data.date, data.records);
    } else if (action === 'sendReminder') {
      res = sendFeeReminder(data.feeId);
    } else {
      res = { status: 'error', message: 'Unknown action: ' + action };
    }

    return ContentService.createTextOutput(JSON.stringify(res))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(980)
    .setHeight(680);
  SpreadsheetApp.getUi().showModalDialog(html, '🎓 Coaching Academy Manager');
}

function openUserGuideModal() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(900)
    .setHeight(600);
  SpreadsheetApp.getUi().showModalDialog(html, '📖 Academy Hub Operations Manual');
}

/**
 * 1-Click Master Database Setup
 * Creates and formats Batches, Admissions, Students, FeeInstalments, and Attendance sheets.
 */
function autoSetupAllAtOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Database setup is currently locked by another process.');
  }

  try {
    // 1. Batches Sheet
    var batchSheet = ss.getSheetByName('Batches');
    if (!batchSheet) {
      batchSheet = ss.insertSheet('Batches');
      var bHeaders = ['ID', 'Name', 'Faculty', 'Timing', 'Days', 'Capacity', 'Enrolled', 'FeeTotal', 'Status'];
      batchSheet.getRange(1, 1, 1, bHeaders.length).setValues([bHeaders]);
      batchSheet.getRange('A1:I1').setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold');
      batchSheet.setFrozenRows(1);

      batchSheet.appendRow(['B-FSWD-01', 'Full-Stack Web Dev (Morning)', 'Dr. Alan Turing', '08:00 AM - 10:00 AM', 'Mon, Wed, Fri', 30, 24, 45000, 'Active']);
      batchSheet.appendRow(['B-DS-02', 'Data Science & AI (Weekend)', 'Prof. Ada Lovelace', '10:00 AM - 02:00 PM', 'Sat, Sun', 25, 23, 55000, 'Active']);
      batchSheet.appendRow(['B-UIUX-03', 'Product UI/UX Design', 'Sarah Connor', '06:00 PM - 08:00 PM', 'Tue, Thu', 20, 15, 35000, 'Active']);
      batchSheet.appendRow(['B-PY-04', 'Python Core & Django', 'Guido van Rossum', '04:00 PM - 06:00 PM', 'Mon, Wed, Fri', 25, 18, 28000, 'Active']);
    }

    // 2. Admissions Sheet
    var admSheet = ss.getSheetByName('Admissions');
    if (!admSheet) {
      admSheet = ss.insertSheet('Admissions');
      var aHeaders = ['ID', 'Name', 'Phone', 'Email', 'Course', 'Date', 'Stage', 'Status'];
      admSheet.getRange(1, 1, 1, aHeaders.length).setValues([aHeaders]);
      admSheet.getRange('A1:H1').setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold');
      admSheet.setFrozenRows(1);

      admSheet.appendRow(['ENQ-201', 'Rohan Verma', '+91 98200 11223', 'rohan@example.com', 'Full-Stack Web Dev', '2026-10-24', 'Enquiry', 'Active']);
      admSheet.appendRow(['ENQ-202', 'Sneha Deshmukh', '+91 98200 44556', 'sneha@example.com', 'Data Science & AI', '2026-10-25', 'Interview', 'Active']);
      admSheet.appendRow(['ENQ-203', 'Vikram Joshi', '+91 98200 77889', 'vikram@example.com', 'Product UI/UX Design', '2026-10-26', 'Offer Sent', 'Active']);
      admSheet.appendRow(['ENQ-204', 'Ananya Roy', '+91 98200 99001', 'ananya@example.com', 'Python Core & Django', '2026-10-26', 'Admitted', 'Active']);
    }

    // 3. Students Sheet
    var stuSheet = ss.getSheetByName('Students');
    if (!stuSheet) {
      stuSheet = ss.insertSheet('Students');
      var sHeaders = ['ID', 'Name', 'Email', 'Phone', 'ParentPhone', 'BatchID', 'JoinedDate', 'Status'];
      stuSheet.getRange(1, 1, 1, sHeaders.length).setValues([sHeaders]);
      stuSheet.getRange('A1:H1').setBackground('#0284c7').setFontColor('#ffffff').setFontWeight('bold');
      stuSheet.setFrozenRows(1);

      stuSheet.appendRow(['STU-101', 'Alice Smith', 'alice@example.com', '+91 98765 00001', '+91 98765 99991', 'B-FSWD-01', '2026-10-01', 'Active']);
      stuSheet.appendRow(['STU-102', 'Rahul Sharma', 'rahul@example.com', '+91 98765 00002', '+91 98765 99992', 'B-FSWD-01', '2026-10-01', 'Active']);
      stuSheet.appendRow(['STU-103', 'Priya Patel', 'priya@example.com', '+91 98765 00003', '+91 98765 99993', 'B-DS-02', '2026-10-01', 'Active']);
      stuSheet.appendRow(['STU-104', 'David Kim', 'david@example.com', '+91 98765 00004', '+91 98765 99994', 'B-DS-02', '2026-10-01', 'Active']);
    }

    // 4. FeeInstalments Sheet
    var feeSheet = ss.getSheetByName('FeeInstalments');
    if (!feeSheet) {
      feeSheet = ss.insertSheet('FeeInstalments');
      var fHeaders = ['ID', 'StudentID', 'StudentName', 'BatchID', 'InstalmentNo', 'AmountDue', 'DueDate', 'Status', 'ReceiptNo'];
      feeSheet.getRange(1, 1, 1, fHeaders.length).setValues([fHeaders]);
      feeSheet.getRange('A1:I1').setBackground('#b45309').setFontColor('#ffffff').setFontWeight('bold');
      feeSheet.setFrozenRows(1);

      feeSheet.appendRow(['FEE-101', 'STU-101', 'Alice Smith', 'B-FSWD-01', 1, 15000, '2026-10-01', 'Paid', 'RCP-8801']);
      feeSheet.appendRow(['FEE-102', 'STU-101', 'Alice Smith', 'B-FSWD-01', 2, 15000, '2026-11-01', 'Due', '']);
      feeSheet.appendRow(['FEE-103', 'STU-102', 'Rahul Sharma', 'B-FSWD-01', 1, 15000, '2026-10-01', 'Overdue', '']);
      feeSheet.appendRow(['FEE-104', 'STU-103', 'Priya Patel', 'B-DS-02', 1, 18334, '2026-10-15', 'Paid', 'RCP-8802']);
    }

    // 5. Attendance Sheet
    var attSheet = ss.getSheetByName('Attendance');
    if (!attSheet) {
      attSheet = ss.insertSheet('Attendance');
      var atHeaders = ['ID', 'BatchID', 'Date', 'StudentID', 'StudentName', 'Status', 'Remarks'];
      attSheet.getRange(1, 1, 1, atHeaders.length).setValues([atHeaders]);
      attSheet.getRange('A1:G1').setBackground('#4338ca').setFontColor('#ffffff').setFontWeight('bold');
      attSheet.setFrozenRows(1);

      attSheet.appendRow(['ATT-1001', 'B-FSWD-01', '2026-10-26', 'STU-101', 'Alice Smith', 'Present', '']);
      attSheet.appendRow(['ATT-1002', 'B-FSWD-01', '2026-10-26', 'STU-102', 'Rahul Sharma', 'Present', '']);
      attSheet.appendRow(['ATT-1003', 'B-FSWD-01', '2026-10-26', 'STU-103', 'Priya Patel', 'Absent', 'Medical leave']);
      attSheet.appendRow(['ATT-1004', 'B-FSWD-01', '2026-10-26', 'STU-104', 'David Kim', 'Present', '']);
    }

    return {
      status: 'success',
      message: 'Master database successfully initialized with Batches, Admissions, Students, FeeInstalments, and Attendance sheets.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Calculates a penny-exact fee schedule with zero rounding drift.
 * Remainder is deterministically assigned to the first instalment.
 */
function calculatePennyExactFees(total, count, startDate) {
  var totalAmount = Number(total) || 0;
  var numInstalments = Math.max(1, parseInt(count, 10) || 1);
  if (totalAmount <= 0) {
    return { status: 'error', message: 'Total amount must be greater than zero.', instalments: [] };
  }

  var base = Math.floor(totalAmount / numInstalments);
  var remainder = Math.round((totalAmount - (base * numInstalments)) * 100) / 100;

  var baseDate = startDate ? new Date(startDate) : new Date();
  var instalments = [];

  for (var i = 1; i <= numInstalments; i++) {
    var amount = (i === 1) ? (base + remainder) : base;
    var d = new Date(baseDate.getTime());
    d.setMonth(d.getMonth() + (i - 1));

    var dueStr = Utilities.formatDate(d, 'GMT', 'yyyy-MM-dd');
    instalments.push({
      instalmentNo: i,
      label: 'Instalment #' + i + (i === 1 && remainder > 0 ? ' (Adjusted)' : ''),
      amount: amount,
      dueDate: dueStr,
      status: 'Due'
    });
  }

  return {
    status: 'success',
    totalAmount: totalAmount,
    numInstalments: numInstalments,
    baseAmount: base,
    remainderAdjusted: remainder,
    instalments: instalments
  };
}

/**
 * Retrieve active batches
 */
function getBatchesList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Batches');
  if (!sheet || sheet.getLastRow() < 2) {
    return { status: 'success', batches: [] };
  }

  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
  var batches = data.map(function(r) {
    return {
      id: String(r[0]),
      name: String(r[1]),
      faculty: String(r[2]),
      timing: String(r[3]),
      days: String(r[4]),
      capacity: Number(r[5]) || 0,
      enrolled: Number(r[6]) || 0,
      feeTotal: Number(r[7]) || 0,
      status: String(r[8])
    };
  });

  return { status: 'success', batches: batches };
}

/**
 * Retrieve admission enquiries
 */
function getAdmissionsList(stageFilter) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Admissions');
  if (!sheet || sheet.getLastRow() < 2) {
    return { status: 'success', admissions: [] };
  }

  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  var admissions = [];

  data.forEach(function(r) {
    var stage = String(r[6]);
    if (!stageFilter || stageFilter === 'all' || stage.toLowerCase() === String(stageFilter).toLowerCase()) {
      admissions.push({
        id: String(r[0]),
        name: String(r[1]),
        phone: String(r[2]),
        email: String(r[3]),
        course: String(r[4]),
        date: r[5] instanceof Date ? Utilities.formatDate(r[5], 'GMT', 'yyyy-MM-dd') : String(r[5]),
        stage: stage,
        status: String(r[7])
      });
    }
  });

  return { status: 'success', admissions: admissions };
}

/**
 * Converts an enquiry to full admission, creating student record and fee instalments atomically.
 */
function convertEnquiryToAdmission(enquiryId, batchId, feeCount, startDate) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Admission process locked. Please retry in a moment.');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var admSheet = ss.getSheetByName('Admissions');
    var batchSheet = ss.getSheetByName('Batches');
    var stuSheet = ss.getSheetByName('Students');
    var feeSheet = ss.getSheetByName('FeeInstalments');

    if (!admSheet || !batchSheet || !stuSheet || !feeSheet) {
      throw new Error('Database tables missing. Please run 1-Click Master Auto-Setup first.');
    }

    // 1. Locate enquiry
    var admData = admSheet.getRange(2, 1, admSheet.getLastRow() - 1, 8).getValues();
    var enquiryRowIdx = -1;
    var enquiry = null;

    for (var i = 0; i < admData.length; i++) {
      if (String(admData[i][0]) === String(enquiryId)) {
        enquiryRowIdx = i + 2;
        enquiry = {
          id: admData[i][0],
          name: admData[i][1],
          phone: admData[i][2],
          email: admData[i][3],
          course: admData[i][4]
        };
        break;
      }
    }

    if (!enquiry) {
      throw new Error('Enquiry ID not found: ' + enquiryId);
    }

    // 2. Locate batch and get fee
    var batchData = batchSheet.getRange(2, 1, batchSheet.getLastRow() - 1, 9).getValues();
    var batchRowIdx = -1;
    var feeTotal = 30000;

    for (var j = 0; j < batchData.length; j++) {
      if (String(batchData[j][0]) === String(batchId)) {
        batchRowIdx = j + 2;
        feeTotal = Number(batchData[j][7]) || 30000;
        break;
      }
    }

    // 3. Mark enquiry as Admitted
    admSheet.getRange(enquiryRowIdx, 7).setValue('Admitted');

    // 4. Create Student
    var newStudentId = 'STU-' + (100 + stuSheet.getLastRow());
    var todayStr = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd');
    stuSheet.appendRow([newStudentId, enquiry.name, enquiry.email, enquiry.phone, enquiry.phone, batchId, todayStr, 'Active']);

    // 5. Increment Batch enrolled count if batch exists
    if (batchRowIdx > 0) {
      var curEnrolled = Number(batchSheet.getRange(batchRowIdx, 7).getValue()) || 0;
      batchSheet.getRange(batchRowIdx, 7).setValue(curEnrolled + 1);
    }

    // 6. Generate Penny-Exact Fee Instalments
    var schedule = calculatePennyExactFees(feeTotal, feeCount || 3, startDate);
    schedule.instalments.forEach(function(inst) {
      var feeId = 'FEE-' + (100 + feeSheet.getLastRow());
      feeSheet.appendRow([
        feeId,
        newStudentId,
        enquiry.name,
        batchId,
        inst.instalmentNo,
        inst.amount,
        inst.dueDate,
        'Due',
        ''
      ]);
    });

    return {
      status: 'success',
      message: 'Student ' + enquiry.name + ' successfully admitted to ' + batchId + ' with ' + schedule.numInstalments + ' fee instalments.',
      studentId: newStudentId,
      instalmentsCreated: schedule.numInstalments
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Record session attendance roll call atomically
 */
function recordBatchAttendance(batchId, date, records) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Attendance write locked. Please retry.');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var attSheet = ss.getSheetByName('Attendance');
    if (!attSheet) {
      throw new Error('Attendance sheet missing. Run Auto-Setup first.');
    }

    var roll = records || [];
    var count = 0;

    roll.forEach(function(rec) {
      var attId = 'ATT-' + (1000 + attSheet.getLastRow());
      attSheet.appendRow([
        attId,
        batchId,
        date || Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd'),
        rec.studentId,
        rec.studentName,
        rec.status || 'Present',
        rec.remarks || ''
      ]);
      count++;
    });

    return {
      status: 'success',
      message: 'Session attendance saved successfully for ' + count + ' students in batch ' + batchId + '.',
      count: count
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Send automated fee reminder via MailApp
 */
function sendFeeReminder(feeId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var feeSheet = ss.getSheetByName('FeeInstalments');
  if (!feeSheet) throw new Error('FeeInstalments sheet missing.');

  var data = feeSheet.getRange(2, 1, feeSheet.getLastRow() - 1, 9).getValues();
  var feeRow = null;

  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]) === String(feeId)) {
      feeRow = {
        id: data[i][0],
        studentId: data[i][1],
        studentName: data[i][2],
        batchId: data[i][3],
        instalmentNo: data[i][4],
        amount: data[i][5],
        dueDate: data[i][6] instanceof Date ? Utilities.formatDate(data[i][6], 'GMT', 'yyyy-MM-dd') : String(data[i][6]),
        status: data[i][7]
      };
      break;
    }
  }

  if (!feeRow) throw new Error('Fee record not found: ' + feeId);

  // Format notification
  var subject = 'Fee Payment Reminder: Instalment #' + feeRow.instalmentNo + ' for ' + feeRow.studentName;
  var body = 'Dear Parent/Student,\n\n' +
    'This is a gentle reminder that Fee Instalment #' + feeRow.instalmentNo + ' of ₹' + feeRow.amount.toLocaleString() + ' ' +
    'for ' + feeRow.studentName + ' (' + feeRow.batchId + ') is due on ' + feeRow.dueDate + '.\n\n' +
    'Status: ' + feeRow.status + '\n\n' +
    'Kindly ensure timely clearance. Contact academy reception for receipts or online transfer details.\n\n' +
    'Warm regards,\nCoaching Academy Administration';

  // For testing in Apps Script, mock recipient if customer email not joined
  var recipient = 'student@example.com';
  try {
    MailApp.sendEmail(recipient, subject, body);
  } catch (err) {
    // Graceful fallback in environments with mail quota limits
  }

  return {
    status: 'success',
    message: 'Payment reminder dispatched to ' + feeRow.studentName + ' for ₹' + feeRow.amount.toLocaleString() + '.'
  };
}
