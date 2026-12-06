# Coaching Academy & Batch Management Hub — Day 5 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Education, Coaching Institutes & Student Lifecycle Management  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Coaching Academy & Batch Management Hub](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🎓 Coaching Academy** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the management portal directly inside your sheet via **🎓 Menu → Open Academy Portal**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself* or *Anyone within your domain*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-05-coaching-academy-hub/
├── Code.gs             # Backend: auto-setup, penny-exact fee math, enquiry-to-admission pipeline, roll call
├── Index.html          # Responsive academy portal (batches, admissions, fee calculator, attendance)
├── usersetup.html      # Operations manual & step-by-step institute walkthrough
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for penny-exact fee split and attendance metrics
│   └── test-coaching-math.mjs
└── README.md           # Documentation, schema reference & business logic guide
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these 5 tabs:

### `Batches`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Unique batch code | `B-FSWD-01` |
| B | `Name` | Course / batch name | `Full-Stack Web Dev (Morning)` |
| C | `Faculty` | Instructor / faculty in-charge | `Dr. Alan Turing` |
| D | `Timing` | Class time slot | `08:00 AM - 10:00 AM` |
| E | `Days` | Schedule days | `Mon, Wed, Fri` |
| F | `Capacity` | Maximum student seats | `30` |
| G | `Enrolled` | Active enrolled students | `24` |
| H | `FeeTotal` | Total course tuition fee | `45000` |
| I | `Status` | Operational status (`Active`, `Archived`) | `Active` |

### `Admissions`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Enquiry identifier | `ENQ-201` |
| B | `Name` | Applicant name | `Rohan Verma` |
| C | `Phone` | Contact telephone | `+91 98200 11223` |
| D | `Email` | Applicant email | `rohan@example.com` |
| E | `Course` | Interested course | `Full-Stack Web Dev` |
| F | `Date` | Enquiry intake date (YYYY-MM-DD) | `2026-10-24` |
| G | `Stage` | Stage (`Enquiry`, `Interview`, `Offer Sent`, `Admitted`) | `Enquiry` |
| H | `Status` | Record state (`Active`) | `Active` |

### `Students`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Student roll identifier | `STU-101` |
| B | `Name` | Student legal name | `Alice Smith` |
| C | `Email` | Student email | `alice@example.com` |
| D | `Phone` | Student telephone | `+91 98765 00001` |
| E | `ParentPhone` | Guardian / parent telephone | `+91 98765 99991` |
| F | `BatchID` | Foreign key matching `Batches.ID` | `B-FSWD-01` |
| G | `JoinedDate` | Admission date (YYYY-MM-DD) | `2026-10-01` |
| H | `Status` | Student standing (`Active`, `Alumni`, `Withdrawn`) | `Active` |

### `FeeInstalments`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Instalment transaction identifier | `FEE-101` |
| B | `StudentID` | Foreign key matching `Students.ID` | `STU-101` |
| C | `StudentName` | Cached student name | `Alice Smith` |
| D | `BatchID` | Foreign key matching `Batches.ID` | `B-FSWD-01` |
| E | `InstalmentNo` | Payment sequence index (1, 2, 3...) | `1` |
| F | `AmountDue` | Penny-exact instalment amount | `15000` |
| G | `DueDate` | Payment deadline (YYYY-MM-DD) | `2026-10-01` |
| H | `Status` | Clearance status (`Due`, `Paid`, `Overdue`) | `Paid` |
| I | `ReceiptNo` | Issued payment receipt code | `RCP-8801` |

### `Attendance`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Roll call record identifier | `ATT-1001` |
| B | `BatchID` | Foreign key matching `Batches.ID` | `B-FSWD-01` |
| C | `Date` | Session date (YYYY-MM-DD) | `2026-10-26` |
| D | `StudentID` | Foreign key matching `Students.ID` | `STU-101` |
| E | `StudentName` | Cached student name | `Alice Smith` |
| F | `Status` | Attendance status (`Present`, `Absent`, `Late`, `Excused`) | `Present` |
| G | `Remarks` | Instructor absence note or reason | `Medical leave` |

---

## 3. Penny-Exact Fee Calculation Algorithm

When dividing tuition fees that do not divide evenly by the instalment count (e.g. ₹35,000 across 3 instalments = ₹11,666.666... each):

```javascript
var base = Math.floor(totalAmount / count);
var remainder = Math.round((totalAmount - (base * count)) * 100) / 100;
var instalments = [];
for (var i = 1; i <= count; i++) {
  instalments.push((i === 1) ? (base + remainder) : base);
}
```

- **Instalment 1:** Receives `base + remainder` (`₹11,668.00`)
- **Instalment 2:** Receives `base` (`₹11,666.00`)
- **Instalment 3:** Receives `base` (`₹11,666.00`)
- **Total Recovered:** Exactly `₹35,000.00` with **0 paise / 0 cents** lost to floating point drift.

---

## 4. Anti-Concurrency Lock Architecture

Every state-mutating operation (`convertEnquiryToAdmission`, `recordBatchAttendance`, `autoSetupAllAtOnce`) acquires a script lock (`LockService.getScriptLock().tryLock(10000)`) to protect against simultaneous teacher roll calls or concurrent enquiry submissions.
