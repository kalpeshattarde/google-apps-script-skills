# PRD — AKcelerateHQ Insurance Policy & Renewal Manager

**Product ID:** `insurance-policy-manager`  
**Category:** `03 Banking, Financial Services & Insurance (BFSI)`  
**Keyword:** `INSURE`  
**Target Buyer:** General insurance brokers, composite financial advisors, health insurance agents, POSPs, and corporate risk management consultancies.  
**Platform:** Google Apps Script V8 (2-file architecture: `src/Code.gs` + `src/Index.html`) reusing `shared/kit/core/`.

---

## 1. Problem Statement & Market Wedge

Insurance brokers and independent advisors manage books of 500 to 5,000+ policies across 15+ different insurance companies (HDFC Ergo, ICICI Lombard, Star Health, Tata AIG, Care, New India Assurance, LIC, Bajaj Allianz). 

1. **Leaked Renewal Commissions:** Brokers lose 20% to 35% of renewal commissions every year because expirations are tracked on messy spreadsheets or buried inside separate insurer login portals.
2. **Client Coverage Lapses:** Clients miss renewal dates, resulting in immediate forfeiture of accrued No Claim Bonus (NCB up to 50%), medical pre-existing waiting period breaks, and catastrophic uninsured claims.
3. **Disorganized Claims Tracking:** When an emergency occurs, clients call in distress. Tracking cashless hospital approvals, garage surveyor visits, and reimbursement queries across chaotic WhatsApp chats creates immense client frustration.

**The Wedge:** An executive Insurance Cockpit with automated 60d/30d/15d/7d renewal radars, 1-click WhatsApp renewal notices, a full claims lifecycle desk, and carrier commission ledger.

---

## 2. Core Schemas

### 1. `Policies`
- `id`: Policy Number / Record Code (`POL-YYYY-NNN`)
- `clientId`: Foreign key to `Clients`
- `insuredName`: Individual or Company Name
- `phone`: Contact Phone (E.164 formatted for WhatsApp)
- `email`: Contact Email
- `carrier`: Insurance Company (HDFC Ergo, ICICI Lombard, Star Health, Care Health, Tata AIG, New India, LIC)
- `policyClass`: Insurance Line (`Health`, `Motor Comprehensive`, `Motor Third-Party`, `Term Life`, `Commercial Fire & Burglary`, `Marine Cargo`, `Cyber & Liability`)
- `sumInsured`: Total Cover Amount (₹)
- `netPremium`: Net Premium before tax (₹)
- `gstAmount`: Statutory 18% GST (₹)
- `grossPremium`: Total Payable Premium (₹)
- `policyStartDate`: Effective Date (`YYYY-MM-DD`)
- `policyExpiryDate`: Expiry Date (`YYYY-MM-DD`)
- `commissionPercent`: Carrier Brokerage Rate (%)
- `commissionAmount`: Brokerage Receivable (₹)
- `policyDocUrl`: Drive or Cloud Link to PDF
- `stage`: Lifecycle Status (`Active In-Force`, `Expiring Soon`, `Grace Period`, `Renewed`, `Lapsed`)

### 2. `Renewals`
- `id`: Renewal Record Code (`RNW-NNN`)
- `policyId`: Foreign key to `Policies`
- `insuredName`: Client Name
- `expiryDate`: Expiry Date
- `daysRemaining`: Calculated days until expiration
- `renewalPremiumDue`: Payable Amount for Renewal (₹)
- `ncbPercent`: No Claim Bonus Discount (%)
- `noticeSentDate`: Date of last reminder notice
- `urgency`: Priority Tier (`30 Days`, `15 Days`, `7 Days`, `Critical`)
- `status`: Tracking State (`Pending Client Payment`, `Payment Collected`, `Policy Renewed`, `Lapsed / Lost`)

### 3. `Claims`
- `id`: Claim Tracking Code (`CLM-YYYY-NNN`)
- `policyId`: Foreign key to `Policies`
- `insuredName`: Client Name
- `dateOfLoss`: Incident / Hospitalization Date
- `claimType`: Nature of Claim (`Cashless Hospitalization`, `Reimbursement Health`, `Motor Accidental Damage`, `Fire & Property Loss`, `Marine Cargo Transit`)
- `tpaName`: Third Party Administrator / Surveyor Agency
- `claimedAmount`: Total Claimed Amount (₹)
- `approvedAmount`: Settled / Approved Amount (₹)
- `deductibleAmount`: Policy Co-pay / Excess Deducted (₹)
- `status`: Lifecycle Stage (`Intimated`, `Surveyor Appointed`, `Documents Submitted`, `Approved / Cashless`, `Settled`, `Repudiated`)
- `notes`: Hospitalization or repair notes

### 4. `Clients`
- `id`: Client Identifier (`CLI-NNN`)
- `clientName`: Individual or Firm Name
- `clientType`: `Individual` or `Corporate`
- `phone`: Mobile Phone Number
- `email`: Email Address
- `panGstin`: Tax ID / PAN
- `totalPolicies`: Count of in-force policies
- `totalAnnualPremium`: Total GWP contribution (₹)
- `status`: `Active`, `Prospect`, `Inactive`

### 5. `Commissions`
- `id`: Commission Ledger Code (`COM-NNN`)
- `policyId`: Policy Number
- `carrier`: Insurance Carrier
- `grossPremium`: Base Premium (₹)
- `brokerRate`: Broker Commission Rate (%)
- `brokerAmount`: Total Broker Commission (₹)
- `subAgentName`: Name of POSP / Referral Partner
- `subAgentShare`: Amount Payable to POSP (₹)
- `netAgencyIncome`: Retained Brokerage (₹)
- `status`: `Pending from Carrier`, `Received`, `Settled to Agent`

---

## 3. Key Automations & Workflows

1. **Executive 8 AM Renewal Digest (`insuranceDailyDigest_`):**
   - Morning script lock (`LEASE_INSURANCE_DIGEST`) compiling:
     - Impending policy expirations within 30 days
     - Critical 7-day expirations facing NCB loss
     - Pending hospital cashless authorizations & surveyor inspections
     - Month-to-date renewal retention percentage
2. **1-Click WhatsApp Drafts:**
   - 30-Day Policy Renewal Notice with NCB savings and payment link
   - 7-Day Urgent Expiry Alert warning against driving uninsured or losing health insurance continuity
   - Claim Intimation Acknowledgment with surveyor contact details
   - Policy Renewal Confirmation & Document Delivery
3. **Automated Premium & Commission Math:**
   - Net Premium + 18% GST = Gross Premium
   - Brokerage Amount = Net Premium × Broker Commission Rate
   - Net Agency Income = Brokerage Amount − Sub-Agent Payout
