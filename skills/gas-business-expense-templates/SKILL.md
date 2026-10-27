---
name: gas-business-expense-templates
description: Financial expense tracking and tax ledger templates for Google Apps Script: GST 2.0 multi-slab calculation, CGST/SGST vs IGST state code deduction from GSTINs, Input Tax Credit (ITC) eligibility analyzer, vendor memory, monthly budget consumption meters, and CSV statement imports.
---

# Business Expense & Tax Ledger Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Database CRUD: [recipes/02-schema-driven-crud.md](../../recipes/02-schema-driven-crud.md). Concurrency: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Sharable templates: `skills/gas-sharable-app-templates/SKILL.md`.

Use this skill when building financial expense trackers, purchase ledgers, and tax compliance templates in Google Apps Script and Google Sheets, featuring multi-tax engines (India GST 2.0 / Global VAT), Input Tax Credit (ITC) eligibility, budget pacing meters, and vendor memory.

Reference implementation: `templates/sharable-app-templates/examples/day-02-expense-tracker/README.md` (`Code.gs`, `Index.html`).

---

## 1. Structured Expense Ledger Schema

The spreadsheet database must store comprehensive transactional, tax, and reimbursement metadata:

| Sheet Tab | Columns / Structure | Purpose |
|---|---|---|
| **`Expenses`** | `ID`, `Date`, `Month`, `Vendor`, `Category`, `Department`, `Amount`, `GST Rate %`, `Taxable Value`, `CGST`, `SGST`, `IGST`, `Claim ITC`, `ITC Amount`, `Payment Mode`, `Paid By`, `Reimbursement`, `Bill To Client`, `Repeats Monthly`, `Vendor GSTIN`, `Tax Type`, `Receipt URL`, `Notes`, `Category ID`, `Department ID`, `Created`, `Updated` | Full transaction ledger |
| **`Categories`** | `ID`, `Name`, `Icon`, `Monthly Budget`, `ITC Blocked` | Budget caps and tax credit eligibility flags |
| **`Departments`** | `ID`, `Name`, `Monthly Budget` | Cost center allocations |
| **`Settings`** | `Key`, `Value` | Currency, tax mode (India GST / Global VAT), business GSTIN, default payer |

Always set frozen header rows (`sheet.setFrozenRows(1)`) and format numeric columns explicitly (`Amount`, `Taxable Value`, `CGST`, `SGST`, `IGST`, `ITC Amount`) with currency format `#,#0.00`.

---

## 2. Tax Calculation Engine (India GST 2.0 & Global VAT)

### Intra-State vs Inter-State Deduction from GSTINs

Under Indian GST, the first 2 digits of a 15-character GSTIN represent the State Code (e.g. `27` for Maharashtra, `29` for Karnataka, `07` for Delhi).

- If the vendor state code matches the business state code: **Intra-state** transaction $\rightarrow$ split tax equally into **CGST** and **SGST** ($50\% / 50\%$).
- If the vendor state code differs: **Inter-state** transaction $\rightarrow$ allocate full tax to **IGST** ($100\%$).

```javascript
function resolveTaxSplit(totalAmount, ratePercent, businessGstin, vendorGstin, forcedType) {
  var rate = Number(ratePercent) || 0;
  var taxable = Math.round((totalAmount / (1 + (rate / 100))) * 100) / 100;
  var taxTotal = Math.round((totalAmount - taxable) * 100) / 100;

  var isInter = false;
  if (forcedType === 'inter') {
    isInter = true;
  } else if (forcedType === 'intra') {
    isInter = false;
  } else if (businessGstin && vendorGstin && businessGstin.length >= 2 && vendorGstin.length >= 2) {
    isInter = businessGstin.substring(0, 2) !== vendorGstin.substring(0, 2);
  }

  if (isInter) {
    return { taxable: taxable, cgst: 0, sgst: 0, igst: taxTotal };
  }
  var half = Math.round((taxTotal / 2) * 100) / 100;
  return { taxable: taxable, cgst: half, sgst: Math.round((taxTotal - half) * 100) / 100, igst: 0 };
}
```

### Input Tax Credit (ITC) Rule Analyzer (Section 17(5))

Not all business expenses are legally claimable for tax credits. The template should evaluate eligibility automatically:

1. **Missing Vendor GSTIN**: If the vendor is unregistered, input tax cannot be claimed.
2. **Blocked Categories under Section 17(5)**: Food & beverages, outdoor catering, health insurance, club memberships, and personal motor vehicles are blocked by statutory rule.
3. **Out-of-State Hotel Stays**: If a vendor charges CGST + SGST in another state, an out-of-state business cannot claim credit against local SGST.

```javascript
function analyzeItcEligibility(expense, categoryConfig, businessGstin) {
  if (!expense.vendorGstin || expense.vendorGstin.trim().length !== 15) {
    return { claimable: false, reason: 'Vendor is unregistered (no GSTIN)' };
  }
  if (categoryConfig && categoryConfig.itcBlocked) {
    return { claimable: false, reason: 'Category is blocked under GST Section 17(5)' };
  }
  if (businessGstin && expense.vendorGstin) {
    var bState = businessGstin.substring(0, 2);
    var vState = expense.vendorGstin.substring(0, 2);
    if (bState !== vState && expense.taxType === 'intra') {
      return { claimable: false, reason: 'Cannot claim CGST+SGST charged in another state' };
    }
  }
  return { claimable: true, reason: 'Eligible for input tax credit' };
}
```

---

## 3. Vendor Memory & Autofill

To minimize manual data entry on mobile screens, the backend indexes historical transactions by vendor name:

```javascript
function getVendorProfile(vendorName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Expenses');
  var data = sheet.getDataRange().getValues();
  var query = vendorName.toLowerCase().trim();

  // Search backward from most recent transaction
  for (var i = data.length - 1; i >= 1; i--) {
    var row = data[i];
    if (String(row[3]).toLowerCase().trim() === query) {
      return {
        category: row[4],
        department: row[5],
        gstRate: row[7],
        paymentMode: row[14],
        vendorGstin: row[19]
      };
    }
  }
  return null;
}
```

When the user types or selects a known vendor, the form immediately auto-populates category, department, tax rate, and GSTIN.

---

## 4. Budget Consumption Meters & Pacing Alerts

Budget meters must distinguish between linear discretionary spend and fixed recurring bills:

1. **Fixed Repeating Bills (Rent, Annual Software)**: Must not be linearly extrapolated across the month. Paying monthly office rent on the 1st of the month does not mean the user is on pace to overspend by $30\times$.
2. **Discretionary Spend (Meals, Supplies, Travel)**: Compares spend through day $D$ of month against $(D / \text{daysInMonth}) \times \text{Budget}$.
3. **Status Badges**: Display text and icon states:
   - `On track` ($\le 80\%$ of budget pace)
   - `Almost used` ($80\% - 100\%$ of total limit)
   - `On pace to overspend` (Discretionary spend pacing $> 100\%$)
   - `Over budget by ₹X` (Actual spend exceeded ceiling)

---

## 5. CSV Statement Importing & Fuzzy Column Matching

Bank statement exports vary wildly across financial institutions. When importing CSV files, recognize headers flexibly:

```javascript
var CSV_ALIASES = {
  date: ['date', 'txn date', 'transaction date', 'bill date', 'value date'],
  amount: ['amount', 'total', 'debit', 'withdrawal amt', 'withdrawal amount', 'value'],
  vendor: ['vendor', 'payee', 'merchant', 'paid to', 'supplier', 'name', 'narration', 'description'],
  category: ['category', 'head', 'expense head', 'account'],
  paymentMode: ['payment mode', 'mode', 'method', 'type']
};

function matchCsvHeaders(headerRow) {
  var map = {};
  headerRow.forEach(function(col, idx) {
    var clean = String(col).toLowerCase().replace(/[^a-z0-9]/g, '');
    for (var key in CSV_ALIASES) {
      if (CSV_ALIASES[key].some(function(alias) { return alias.replace(/[^a-z0-9]/g, '') === clean; })) {
        if (map[key] === undefined) map[key] = idx;
      }
    }
  });
  return map;
}
```
