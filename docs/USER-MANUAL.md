# User Manual — AKcelerateHQ apps

**For:** the staff who use these apps day to day. It covers what's common to every app, then how to do the job in each one. (If you're deploying an app, see [SETUP-GUIDE.md](SETUP-GUIDE.md) instead.)

## Signing in & what you can do

Open the web app link your admin shares. You sign in with your **Google account**. What you can see and do depends on the **role** your admin gave you on the Users page:

- **none** — no access (the default for anyone not added).
- **customer** — sees only their own records (used by client portals).
- **viewer** — read-only.
- **editor** — create and edit records, run day-to-day actions.
- **admin** — everything, including the Users and Settings pages.

## The common screens (every app)

- **Navigation** — the left menu lists only the pages your role may open.
- **Notifications** (bell) — in-app messages (e.g. reminders). Email copies go out too, per your preferences.
- **Settings → Branding** (admin) — app/company name, logo, colour, currency, address, tax id.
- **Users** (admin) — add people and set roles; switch **Active** off to remove access.
- **Logs** (admin) — a record of what happened; the first place to look if something seems off.

## Automations (⚡): what the app does by itself

Every app does some work for you without anyone pressing a button: a morning briefing, tomorrow's appointments, leases or memberships ending, fees or payments to collect, papers about to expire. Each app has the ones its trade needs.

**Where (admins):** the **⚡** button at the top of the app. On a phone: **⚙ settings → ⚡ Automations**.

**What you can do there:**
- Turn each automation on or off (the tick box).
- Choose when it runs: the hour, and the weekday or the day of the month for weekly and monthly ones.
- **Run now**: run one straight away, for example to see what it sends.
- See when it last ran and what it did ("3 leases: sent to 2 people"), and when it runs next.
- **Pause all**: nothing runs by itself until you turn them on again (the nightly clean-up still runs).

**Who gets the messages:** briefings and lists go to your team (everyone with the editor or admin role) as a notification in the bell, and by e-mail unless that person turned e-mail off (bell → preferences → "Follow-ups and daily digests"). Automations marked **Reaches your customers** send messages to customers: they stay off until an admin turns them on. If an automation fails three times in a row, every admin gets a notification.

**Google's limits, in plain words** (the ⚡ window shows your numbers):
- **Triggers:** Google lets each person have 20 scheduled tasks ("triggers") per app. All of an app's automations share **one** hourly check, so turning more on never uses more.
- **Run time:** a free Google account gets **90 minutes a day** of scheduled work for all its apps and scripts together (Google Workspace: 6 hours). These apps use seconds a day; if one ever gets close, automations wait until the next day.
- **E-mails:** about **100 a day** on a free account, **1,500** on Google Workspace, for all your apps together. Notifications inside the app are not counted. If you run several apps on one Gmail account, keep e-mail for what people really read.
- **Timing:** Google runs the hourly check at a minute of its choosing, so "08:00" means "between 08:00 and 09:00".
- **One run lasts at most 6 minutes;** anything that does not fit runs at the next hourly check.

**Turning them on for the first time:** spreadsheet menu → **⚡ Set up the app** (or **Turn on** in the ⚡ window). Running it again later is safe: it never turns back on an automation you turned off.

## AKcelerateHQ Sales CRM — leads & follow-ups

1. **+ New lead**: add a lead (title, customer, value) and set a **Next follow-up** date. The owner is you.
2. **Click a lead** to open it on the right. There you can:
   - change the **stage** (or use **Mark Won** / **Mark Lost**, with a reason);
   - change the **Next follow-up** date;
   - **log an activity** (call, email, meeting, note).
   Click **Save changes**.
3. **The four cards at the top** (Overdue, Due Today, Next 7 Days, No Date Set) count your open leads. Click a card to show only those leads; click it again to show all.
4. **🌐 Web-to-Lead** (editors): record an inquiry that came by phone, email or your website. It creates the customer and a new lead due today. It's not a form for website visitors.
5. **📥 Export CSV** downloads the leads on screen (at most the newest 500).
6. **Every morning**, each lead's owner gets one **"leads need follow-up"** reminder (in-app + e-mail) for leads due today or overdue. Won and Lost leads drop out.
   - Reminders only go to people on the Users page who are **active**.
   - If a due lead has no owner, or its owner isn't an active user, the **admins** are told instead, so the lead can be reassigned.
7. **🌱 Load Sample Data** (admins only) fills an **empty** app with made-up demo leads. Don't use it on a live sheet.

## AKcelerateHQ Invoice Manager — quotes, invoices & payments

1. **Quote** → create with line items (quantity, unit price, GST %). Send it; mark it **Accepted** when the customer agrees.
2. **Convert** the accepted quote → it becomes a numbered **invoice** (INV-000001…) with the same totals.
3. (Or create an invoice directly.) Totals are **subtotal + tax, exact to the penny**.
4. **Record payments** against the invoice as they arrive — each is kept as history and the **outstanding balance is worked out for you**; the status moves Sent → Part-paid → Paid.
5. **Overdue invoices** are chased automatically once a day by email.
   *(A branded PDF of the invoice is planned but not available yet.)*

## AKcelerateHQ Coaching Academy Manager — admissions, classes & fees

1. **Admissions** — a prospective student submits an enquiry (or staff add one). Work it through **Contacted → Trial**.
2. **Admit** the enquiry into a **batch** — this enrols the student.
3. **Batches & roster** — create batches (subject, fee); the roster lists enrolled students.
4. **Attendance** — mark each student present/absent per class date (re-marking just updates that day).
5. **Fees** — generate a student's batch fee as **instalments**; they show up as dues that are tracked and chased like any payment, and you can see each student's **outstanding**.

## AKcelerateHQ Appointment Booking — appointments & bookings

1. **Availability** comes from the working hours and slot length set at setup (service durations too).
2. **Book** a client into a free slot — a **Google Calendar event + invite** is created automatically; double-booking is prevented.
3. Clients get a **reminder email before their appointment** (sent daily for upcoming bookings), cutting no-shows.
4. Change an appointment's status (Booked/Confirmed/Completed/Cancelled) as things progress.

## AKcelerateHQ Inventory Manager — inventory & purchasing

1. **Products** — add items with price, stock and a **reorder level**.
2. **Stock movements** — record stock in/out/adjustments; the running stock is always from the movement history.
3. **Purchase orders** — raise a PO to a supplier (auto-numbered PO-00001…); **receive** goods against it (fully or partially) and the product stock goes up automatically.
4. **Reorder report** — lists everything at or below its reorder level, so you know what to buy.

## AKcelerateHQ Marketing Planner — marketing tracker (prototype)

A content pipeline (Idea → Draft → Approved → Published) and a **leads-by-source** tally. It tracks; it does **not** post to social platforms or do ad attribution. Treat it as an internal prototype.

## Your data is yours

Everything lives in **your own Google Sheet**. You can download it any time (File → Download) and Google keeps version-history backups automatically.

---

*These apps are currently in testing and have not yet been run on a live Google deployment; some steps above describe how they are designed to work once deployed.*
