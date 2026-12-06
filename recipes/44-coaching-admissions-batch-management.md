# 44 · Coaching academy admissions, batch scheduling, and fee instalments

**Problem.** Tuition classes, coaching centres, and training academies struggle with fragmented spreadsheets for student inquiries, batch schedules, installment fee collections, and class attendance. Fee collections are missed, parent follow-ups are manual, and attendance tracking across registers is prone to human error.

**Recommended solution.** Implement a unified education management workflow inside Google Apps Script:

- `CoachingBatches.gs`: Manages Batches (course name, days of week, start/end time, capacity) and Student Enrollments.
- `FeeScheduler.gs`: Generates instalment schedules upon admission (e.g. 3 monthly payments), tracking paid amounts, pending dues, and overdue dates.
- `StudentAttendance.gs`: Records class-by-class session attendance (`ClassSessions` × `StudentAttendance`) with one-click multi-student roster marking.
- Automated Reminders: Daily trigger queries unpaid fee instalments due in the next 3 days and sends WhatsApp/Email notifications to parents with Razorpay payment links.

**Prerequisites.** An app project created with `create-app --blueprint services`. Skills: `gas-ui-ux-builder` and `gas-quote-to-invoice`.

---

## 1. Schema design for coaching institutions

Add the following entities to `Schemas.gs`:

```javascript
// Schemas.gs (deltas)
const COACHING_TABLES = {
  Batches: {
    name: 'Batches',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true }, // e.g. "Class 10 CBSE Math - Morning"
      { name: 'subject', type: 'string' },
      { name: 'scheduleDays', type: 'string' }, // "Mon,Wed,Fri"
      { name: 'timeSlot', type: 'string' }, // "08:00 - 09:30"
      { name: 'capacity', type: 'number', default: 30 },
      { name: 'feeTotal', type: 'number', required: true },
      { name: 'instalmentsCount', type: 'number', default: 3 },
      { name: 'status', type: 'string', default: 'ACTIVE' }
    ]
  },
  Enrollments: {
    name: 'Enrollments',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'studentId', type: 'ref', table: 'Customers', required: true },
      { name: 'batchId', type: 'ref', table: 'Batches', required: true },
      { name: 'enrolledDate', type: 'date', required: true },
      { name: 'status', type: 'string', default: 'ENROLLED' } // ENROLLED, COMPLETED, DROPPED
    ]
  },
  FeeInstalments: {
    name: 'FeeInstalments',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'studentId', type: 'ref', table: 'Customers', required: true },
      { name: 'batchId', type: 'ref', table: 'Batches', required: true },
      { name: 'instalmentNumber', type: 'number', required: true },
      { name: 'amountDue', type: 'number', required: true },
      { name: 'amountPaid', type: 'number', default: 0 },
      { name: 'dueDate', type: 'date', required: true },
      { name: 'paidDate', type: 'date' },
      { name: 'status', type: 'string', default: 'PENDING' }, // PENDING, PAID, OVERDUE
      { name: 'receiptNumber', type: 'string' }
    ]
  },
  StudentAttendance: {
    name: 'StudentAttendance',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'batchId', type: 'ref', table: 'Batches', required: true },
      { name: 'studentId', type: 'ref', table: 'Customers', required: true },
      { name: 'sessionDate', type: 'date', required: true },
      { name: 'status', type: 'string', default: 'PRESENT' }, // PRESENT, ABSENT, LATE, EXCUSED
      { name: 'remarks', type: 'string' }
    ]
  }
};
```

---

## 2. Automated fee instalment generation upon admission

When a student inquiry is converted to an enrolled student, create the student record and generate the instalment payment plan in a single transaction:

```javascript
// FeeScheduler.gs
function admitStudentAndScheduleFees_(studentData, batchId, firstDueDate) {
  return Db.withLock_('admit-' + batchId, function() {
    const batch = Db.get('Batches', batchId);
    if (!batch) throw AppError('NOT_FOUND', 'Batch not found');

    // 1. Create or update student record
    let studentId = studentData.id;
    if (!studentId) {
      const student = Db.create('Customers', {
        name: studentData.name,
        phone: studentData.phone,
        email: studentData.email,
        parentName: studentData.parentName,
        parentPhone: studentData.parentPhone,
        status: 'ACTIVE'
      });
      studentId = student.id;
    }

    // 2. Create Enrollment
    Db.create('Enrollments', {
      studentId: studentId,
      batchId: batchId,
      enrolledDate: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
      status: 'ENROLLED'
    });

    // 3. Generate Fee Instalments
    const count = batch.instalmentsCount || 3;
    const instalmentAmount = Math.round((batch.feeTotal / count) * 100) / 100;
    const startDate = new Date(firstDueDate || Date.now());

    for (let i = 1; i <= count; i++) {
      const dueDate = new Date(startDate);
      dueDate.setMonth(dueDate.getMonth() + (i - 1));

      Db.create('FeeInstalments', {
        studentId: studentId,
        batchId: batchId,
        instalmentNumber: i,
        amountDue: instalmentAmount,
        amountPaid: 0,
        dueDate: Utilities.formatDate(dueDate, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
        status: 'PENDING'
      });
    }

    return { studentId: studentId, instalmentsCreated: count };
  });
}
```

---

## 3. Daily fee payment reminders via WhatsApp and Email

A time-driven trigger runs daily at 9:00 AM to notify parents of instalments due in the next 3 days:

```javascript
// FeeReminders.gs
function sendDueFeeReminders() {
  const tz = Session.getScriptTimeZone();
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 3);
  const targetDateStr = Utilities.formatDate(targetDate, tz, 'yyyy-MM-dd');

  // Query instalments due on target date that are still pending
  const dues = Db.query('FeeInstalments', {
    where: { dueDate: targetDateStr, status: 'PENDING' },
    limit: 50
  });

  for (let i = 0; i < dues.items.length; i++) {
    const item = dues.items[i];
    const student = Db.get('Customers', item.studentId);
    const batch = Db.get('Batches', item.batchId);
    if (!student) continue;

    const recipientPhone = student.parentPhone || student.phone;
    const recipientEmail = student.email;

    const message = 'Dear Parent, fee instalment #' + item.instalmentNumber + ' for ' +
      student.name + ' (' + batch.name + ') of Rs ' + item.amountDue +
      ' is due on ' + item.dueDate + '. Kindly pay on time.';

    // Send via WhatsApp if configured
    if (recipientPhone && typeof WhatsApp !== 'undefined') {
      try {
        WhatsApp.sendText(recipientPhone, message);
      } catch (e) {
        Log.warn('fees', 'WhatsApp reminder failed for ' + recipientPhone + ': ' + e.message);
      }
    }

    // Send via Email
    if (recipientEmail) {
      try {
        MailApp.sendEmail({
          to: recipientEmail,
          subject: 'Fee Reminder: ' + batch.name + ' - Instalment #' + item.instalmentNumber,
          body: message
        });
      } catch (e) {
        Log.warn('fees', 'Email reminder failed for ' + recipientEmail + ': ' + e.message);
      }
    }
  }
}
```

---

## Test

1. Add mock students and batches to test database.
2. Execute admission and fee scheduling:
   ```javascript
   function testCoachingWorkflow() {
     const batch = Db.create('Batches', {
       name: 'Physics Batch A',
       feeTotal: 15000,
       instalmentsCount: 3
     });

     const res = admitStudentAndScheduleFees_({
       name: 'Rohan Sharma',
       parentPhone: '+919820098200',
       email: 'rohan@example.com'
     }, batch.id, '2026-11-01');

     Assert.equal(res.instalmentsCreated, 3);

     const instalments = Db.query('FeeInstalments', { where: { studentId: res.studentId } });
     Assert.equal(instalments.items.length, 3);
     Assert.equal(instalments.items[0].amountDue, 5000);
   }
   ```

---

## Common failures

- **Instalment rounding remainder**: When dividing total fees by instalments (e.g. ₹10,000 / 3), adjust the final instalment to account for rounding differences.
- **Concurrent batch capacity overflow**: Always acquire `Db.withLock_` before enrolling students into limited-capacity batches.
