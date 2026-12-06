# Gumroad listing (draft): AKcelerateHQ Appointment Booking

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.5.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.5.0 is this app's pass before sale: services the business set up itself could never be booked, reminder e-mails were signed "AKcelerateHQ", a cancelled appointment could be re-opened over the next booking, and a revenue figure came from made-up prices (apps/appointment-booking/docs/CHANGES.md). The published free template is still from `a82113c` (v0.4.0), so push v0.5.0 first. On the real copy, book one appointment for a second e-mail address you own: the calendar invitation and the reminder e-mail are what the tests cannot show. Setup guide (PDF): `node tools/build-setup-guides.mjs appointment-booking` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/appointment-booking/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push appointment-booking --edition`, then `share appointment-booking --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Appointment Booking for Google Sheets

**Summary:** Bookings without clashes, in your Google Calendar, with e-mail reminders. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Two customers booked into the same hour, a diary spread across a notebook and WhatsApp chats, and customers who simply forget to come. This app keeps a practice's appointments in one Google Sheet that you own, puts every booking in your Google Calendar and reminds each customer by e-mail.

### What it does

- **No double bookings:** the free times for a day are your working hours (9 AM to 6 PM, every 30 minutes, up to 60 days ahead) less what is already booked and anything busy in your Google Calendar. Each booking is checked again as it is saved, so two people taking the same time at once cannot both get it.
- **In your Google Calendar:** every booking becomes an event in your calendar with the customer invited, so Google e-mails them the invitation. Moving an appointment moves its event; cancelling removes it and frees the time.
- **Your own services:** your list of services and how long each takes (it comes with four to start from). Each is booked for its own length.
- **Done and no-show, by the clock:** mark a visit done on its day and a no-show once its time has passed. A cancelled appointment is booked again, never re-opened over someone else's booking.
- **WhatsApp messages written for you:** a confirmation or reminder, a "we missed you" for a no-show, a cancellation note and a thank-you, signed with your business name. It finds the number in your customer list, or you type it. You press send.
- **Works for you every day.** Three automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: an e-mail reminder to each customer with an appointment in the next two days, once per appointment (9 AM, on from the start), tomorrow's appointments for your team (6 PM) and last week's no-shows to call back (Mondays, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- The customer's e-mail address for each booking: the calendar invitation and the reminder go there.
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day (each reminder is one e-mail); more on Google Workspace. The ⚡ window in the app shows them.
- Set up for India: times are India time (IST) as the copy comes. For another time zone, ask us before you buy.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access (your Sheet, your Google Calendar, and sending e-mail as you).
3. In the app, open **⚙** and enter your business name: it signs your reminder e-mails and WhatsApp messages.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied, and the bookings in your own Google Calendar. We do not see it.

**Can customers book online by themselves?**
Not with this app: you or your staff book them in, from the app on a phone or a computer. There is no public booking page.

**Can I use my own services and hours?**
Services, yes. Add them once in your copy: Extensions, Apps Script, Project Settings, Script properties, a property named BOOKING_SERVICES with each service and its minutes, for example {"Haircut": 30, "Colour & cut": 90}. Hours are 9 AM to 6 PM every day as it comes: to keep a time or a whole day free, put an event over it in your Google Calendar. Other hours are part of our setup service.

**Can two people be booked at the same time?**
No. The app keeps one diary and never lets two appointments overlap, so it suits one practitioner, one room or one chair. It is not made for group classes with several people at once.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed. The only thing it sends your customers by itself is the reminder e-mail, from your own Google account.

**Can my front desk use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your business after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, appointments, booking, calendar, reminders, clinic, small business
