# 47 · Clinic patient records, vital signs assessment, and digital prescriptions

**Problem.** Outpatient clinics, doctors, and healthcare practitioners lose significant clinical time writing paper prescriptions, retrieving historical consultation records, and calculating drug quantities manually. Missed contraindication warnings (e.g., penicillin allergies) and untracked vital signs trends (BMI, blood pressure spikes) increase clinical risks and administrative burdens.

**Recommended solution.** Implement an electronic medical record (EMR) and digital prescription system in Google Apps Script:

- `ClinicService.gs`: Evaluates vital signs in real time (WHO BMI categorization and AHA/ACC blood pressure staging) and computes total required drug units from standard frequency signatures (`1-0-1`, `OD`, `TDS`).
- `Patient Registry`: Tracks longitudinal medical records, emergency contacts, and active drug allergies with high-visibility contraindication warnings.
- `Clinical Rx Pad`: Multi-line prescription composer combining diagnosis, dosage form, intake timing (before/after food), duration, and lifestyle instructions.
- `Formulary Inventory`: Tracks medicine stock levels and standard strengths across common clinical therapeutics.

**Prerequisites.** An app project created with `create-app --blueprint services` or standalone bound sheet.

---

## 1. Clinical Data Schema

Add the following entities to `Schemas.gs` or the clinic database:

```javascript
const CLINIC_TABLES = {
  Patients: {
    name: 'Patients',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'age', type: 'number', required: true },
      { name: 'gender', type: 'string', required: true },
      { name: 'phone', type: 'string', required: true },
      { name: 'bloodGroup', type: 'string' },
      { name: 'allergies', type: 'string', default: 'None' },
      { name: 'medicalHistory', type: 'string' }
    ]
  },
  Visits: {
    name: 'Visits',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'patientId', type: 'ref', table: 'Patients', required: true },
      { name: 'visitDate', type: 'date', required: true },
      { name: 'bp', type: 'string' }, // e.g. "120/80"
      { name: 'pulse', type: 'number' },
      { name: 'tempF', type: 'number' },
      { name: 'weightKg', type: 'number' },
      { name: 'heightCm', type: 'number' },
      { name: 'bmi', type: 'number' },
      { name: 'diagnosis', type: 'string', required: true },
      { name: 'prescriptionId', type: 'ref', table: 'Prescriptions' }
    ]
  },
  Prescriptions: {
    name: 'Prescriptions',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'patientId', type: 'ref', table: 'Patients', required: true },
      { name: 'visitId', type: 'ref', table: 'Visits', required: true },
      { name: 'date', type: 'date', required: true },
      { name: 'itemsJson', type: 'string', required: true },
      { name: 'advice', type: 'string' },
      { name: 'followUpDate', type: 'date' }
    ]
  },
  Medicines: {
    name: 'Medicines',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'brandName', type: 'string', required: true },
      { name: 'genericName', type: 'string', required: true },
      { name: 'strength', type: 'string', required: true },
      { name: 'defaultDosage', type: 'string', default: '1-0-1' },
      { name: 'stock', type: 'number', default: 0 }
    ]
  }
};
```

---

## 2. Vital Signs & Dosage Mathematics

Screening indicators for adults (sources: WHO BMI cut-offs; ACC/AHA blood-pressure categories as tabulated by CDC — see `research/sources.md`). They support, never replace, clinical judgement; the template shows no category for patients under 18. The full version is `sharable-app-templates/examples/day-08-clinic-patient-manager/ClinicService.gs`.

```javascript
// BMI: weight (kg) / [height (m)]^2 — WHO adult categories (18+ only; children use growth references)
function calculateBmi(weightKg, heightCm) {
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  let category = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi >= 25.0 && bmi < 30.0) category = 'Overweight';
  else if (bmi >= 30.0) category = 'Obese';
  return { bmi, category };
}

// Units to dispense — ONLY for known frequencies; null means "ask the clinician", never a guess.
// (A lookup with "|| 1" would turn QID, SOS or a typo into once a day: a 4x under-dispense for QID.)
const FREQUENCIES = { OD: 1, QD: 1, HS: 1, BD: 2, BID: 2, TDS: 3, TID: 3, QDS: 4, QID: 4 };
function calculateTotalUnits(frequency, days) {
  if (!(days >= 1 && days <= 365) || Math.floor(days) !== days) return null;
  const code = String(frequency).trim().toUpperCase().replace(/\./g, '');
  let perDay = FREQUENCIES[code];
  if (perDay === undefined && /^(\d|1\/2)(-(\d|1\/2)){1,3}$/.test(code)) {
    perDay = code.split('-').reduce((sum, p) => sum + (p === '1/2' ? 0.5 : Number(p)), 0);
  }
  return perDay > 0 ? Math.ceil(perDay * days) : null;   // half doses round up to whole units
}
```

---

## 3. Clinical Workflow & Prescription Issuance

1. **Patient Intake:** Search existing records by phone number or register a new patient profile. Contraindicated allergies are highlighted in red.
2. **Clinical Assessment:** The physician records only what was measured; an empty vital stays empty (never a "normal" default). BMI and blood-pressure categories come back with the saved visit, for adults only.
3. **Prescription Ordering:** Select drugs from the formulary or enter custom medications. **Check quantities** asks the server for the units to dispense; for a frequency the calculator does not know, the clinician enters the quantity, and the record says which it was (`quantitySource`).
4. **Record:** Consultation notes and the prescription are written under `LockService(10000)`, with ids from counters (`PT-0001`, `VST-0001`, `RX-0001`) and dates in the script time zone.
5. **Access:** every server call checks the caller — the owner or a sheet editor running the script as themselves, or a Google account in the `CLINIC_STAFF` Script Property. Anonymous web visitors and other accounts are refused.
