# Gumroad listing (draft): AKcelerateHQ CA Practice & Compliance Tracker

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.4.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.4.0 fixed the daily work first ("+ Manual Filing" always failed, a filed return could be moved back by any staff member while its fee could not be billed, the Filings page empty live because months come back from Google Sheets as dates, a "successfully filed" WhatsApp for a return not filed, the dashboard's "Update" wiping the fee and challan): the published free template is still v0.3.0, so push v0.4.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs ca-compliance-tracker` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/ca-compliance-tracker/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push ca-compliance-tracker --edition`, then `share ca-compliance-tracker --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour (re-render them from v0.4.0's preview). Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ CA Practice & Compliance Tracker for Google Sheets

**Summary:** Every client's GST, TDS and ITR due dates, documents and fees in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
A return missed because nobody saw the date coming, the same client asked three times for one bank statement, and fees for filed returns never billed. This app runs a CA or tax practice's clients, returns, documents and fees in one Google Sheet that you own.

### What it does

- **Returns by each client's profile:** keep each client's PAN and GSTIN (format checked), GST filing frequency and whether TDS applies. Generate a month and every active client gets the returns its profile calls for: GSTR-1 and GSTR-3B every month for monthly filers, at the quarter's end for quarterly (QRMP) filers, and the quarterly TDS return (26Q). No return is created twice.
- **Due dates that follow the rules:** GSTR-1 by the 11th (the 13th for quarterly filers), GSTR-3B by the 20th (the 22nd or 24th for quarterly filers, by the state in the client's GSTIN), TDS returns by 31 Jul, 31 Oct, 31 Jan and 31 May. These are the standard dates: when an extension is announced, change the date on the return. ITR, Tax Audit, ROC, GSTR-9 and other returns are added by hand with the due date you enter.
- **Documents, checked off and chased:** each return gets a checklist of the documents it needs (for GSTR-3B: purchase register, bank statement, GSTR-2B reconciliation, challan proof); tick each one in or add your own, and the return moves to "Docs received" when all are in. **Documents to chase** lists every client who still owes something, overdue and soonest first, with one WhatsApp per client listing everything missing and the day you last chased them.
- **From documents to filed:** each return moves through Pending docs, Docs received, In computation, Challan pending, Ready to file and Filed, with its tax payable, challan reference and owner on your team. Filed needs the ARN, and a filed return is locked: staff cannot change it or move it back; an admin can reopen it.
- **Fees:** an agreed fee on each return, marked Unbilled, Billed or Paid with a receipt reference, and each client's annual retainer. The dashboard shows overdue returns, those due in 7 days and the fees billed but not paid.
- **WhatsApp messages written for you,** in your practice's name: the documents still missing, the tax payable with its due date, and the filing confirmation with the ARN, each offered only when it is true for that return. You press send.
- **Works for you every morning.** Three automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: each person's returns due in the next 3 days or overdue (8 AM), this week's filing deadlines (Mondays, 9 AM) and returns filed in the last 60 days whose fee is not billed yet (Fridays, 4 PM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one practice: use it and change it for your own firm; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙ Practice Settings** and enter your practice's name (it signs your WhatsApp messages); then add your clients with their GST frequency and whether TDS applies, and choose **+ Generate Month** on the **Filings & Checklist** page.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it file returns or connect to the GST or income tax portal?**
No. You file on the portal as you do now, then record the ARN in the app. It keeps track of what is due, what is missing and what is filed.

**Are the due dates always right?**
They are the standard dates for GSTR-1, GSTR-3B and quarterly TDS returns. When the government extends a date, change it on the return. For an ITR, audit, ROC or other return you add by hand, you enter the due date.

**Does it take payments?**
No. You mark a fee Billed or Paid and note the receipt reference. The messages to clients carry no payment details.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my staff use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person under Practice Settings with a role: viewer, editor (moves returns, ticks documents, records fees) or admin. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your practice after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, chartered accountant, CA practice, GST, TDS, compliance, tax practitioner, due dates, small business
