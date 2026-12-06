# Gumroad listing (draft): AKcelerateHQ Insurance Policy & Renewal Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.3.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.3.0 fixed renewals and money first (a renewed policy was never due again because it stayed in Renewed, money was prefilled or made up with a 15% default and invented POSP splits, blank amounts on claims became ₹0 and wiped approved amounts, WhatsApp notices made up policy numbers and claim details when none was selected, and sample data took numbers that real records then collided with): the published free template is still v0.2.0, so push v0.3.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs insurance-policy-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/insurance-policy-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push insurance-policy-manager --edition`, then `share insurance-policy-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour (re-render them from v0.3.0's preview). Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Insurance Policy & Renewal Manager for Google Sheets

**Summary:** Every policy, renewal deadline, claim and commission in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
A policy lapsing because nobody tracked its grace period, renewal commissions missed, and claims stuck with no update. This app runs an insurance agency or broker's policies, renewals, claims, clients and commissions in one Google Sheet that you own.

### What it does

- **Master policies by client and cover:** record each policy with the insured person's details, insurer (HDFC ERGO, ICICI Lombard, Star Health, Care, Tata AIG, Bajaj Allianz, New India, LIC or any carrier), policy class (Health, Motor Comprehensive, Motor Third-Party, Term Life, Commercial Fire, Marine Cargo), sum insured, net premium, GST rate (exempt for individual health and life, 18% for motor and general), gross premium and commission percentage.
- **Renewal countdown with rules for each cover:** see policies expiring in 30, 60 or 90 days, or already in their grace period. Motor policies have no grace period and flag risk of No Claim Bonus (NCB) loss after 90 days; health and life policies show their 30-day grace period (keeping waiting-period credits or avoiding lapse).
- **Renewals that record the new term:** when a policy is renewed, enter the new gross premium, renewal date and payment reference. The app works out the new net premium, commission and new expiry date, keeps the renewal in history, and leaves the policy Active In-Force so next year's renewal comes due on time.
- **Claims processing desk:** log each claim against its policy with the date of loss, claim type (Cashless Hospitalization, Reimbursement Claim, Motor Own Damage, Third-Party Liability, Fire / Property Damage), TPA name and claimed amount. Move each claim through Intimated, Surveyor Appointed, Documents Submitted, Approved / Cashless, Settled or Repudiated, tracking approved and deductible amounts.
- **Client portfolios and brokerage ledger:** track total policies and annual premium for each client. View carrier brokerage and commission earned across original issues and renewals, showing net premium, commission percentage and commission amount.
- **WhatsApp messages written for you:** draft a renewal reminder tailored to the cover's deadline, a claim status update or a renewal confirmation, signed in your agency's name. You check the message and press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: the daily renewal briefing on active policies, premiums and claims (daily, 8 AM), renewals due in the next 30 days (Mondays, 9 AM), policies that expired in the last 30 days without renewal (daily, 10 AM) and claims still open after 15 days (Fridays, 11 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one agency: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙ Agency Settings** and enter your agency's name (it signs your WhatsApp messages); then add your clients under **Insured Clients** and enter your first policy with **+ Issue Policy**.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it connect directly to insurers, TPAs or insurance portals?**
No. You issue policies and file claims on the insurer's portal as you do now, then record the details, policy number and claim status in the app.

**Does it take online premium payments?**
No. You record the renewal premium, payment date and payment or cheque reference. It does not collect money online.

**Does it store policy schedules or claim documents?**
No. You can store an external document link (such as a Google Drive link) on each policy. Files are not uploaded to the sheet.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my staff use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person under Settings with a role: viewer, editor (issues policies, records renewals, logs claims) or admin. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your agency after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, insurance agency, policy tracker, renewal reminder, insurance broker, claims tracker, commission tracker, small business
