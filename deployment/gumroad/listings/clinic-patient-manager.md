# Gumroad listing (draft): AKcelerateHQ Clinic & Patient Appointment Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.3.0) on 2026-11-19, then v0.3.1 (its WhatsApp receipt no longer calls itself a tax invoice); tests run on simulated Google services, not a live account. Setup guide (PDF): `node tools/build-setup-guides.mjs clinic-patient-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/clinic-patient-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push clinic-patient-manager --edition`, then `share clinic-patient-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: your decision (`products.json` holds the plan's idea). Patient records are health data: before selling, have the privacy line below confirmed (the akhq-legal-and-compliance skill, DPDP Act). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Clinic & Patient Appointment Manager for Google Sheets

**Summary:** OPD tokens, prescriptions and bills in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
A crowded waiting room, patients asking "how long?", and prescriptions and bills on paper slips. This app runs a clinic's appointments, token queue, consultations and bills in one Google Sheet that you own.

### What it does

- **Appointments and tokens per doctor:** each booking gets the doctor's next token number for that day, and a number is never given twice, even after a cancellation. A doctor sees one patient at a time.
- **A waiting-room screen:** open it on a TV or tablet; it shows token numbers only (no patient names) and refreshes every 20 seconds.
- **Patient records:** blood group, allergies, chronic conditions, emergency contact, notes, and every past visit.
- **Consultations:** vitals (BP, pulse, temperature, SpO2, weight), diagnosis, prescribed medicines, lab tests and the follow-up date.
- **OPD bills and receipts:** the fee and how it was paid (UPI, cash, card, net banking), with the day's collection.
- **WhatsApp messages written for you:** appointment confirmation, prescription summary, payment receipt and follow-up reminder. You press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: today's appointments, doctors on duty and follow-ups due (8 AM), tomorrow's appointments for each doctor, to confirm with patients (6 PM), follow-up visits due in the next 7 days (Mondays, 9 AM) and bills of the last 60 days still unpaid (Fridays, 5 PM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one clinic: use it and change it for your own practice; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your clinic's name and address, then add your doctors.

### Questions

**Where are my patients' records?**
In your own Google Drive, in the Sheet you copied. We do not see them. Who can open them is up to you: share the Sheet and the app only with your staff.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can the reception and the doctors use it at the same time?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your clinic after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, clinic, OPD, doctor appointments, patient records, token queue, small business
