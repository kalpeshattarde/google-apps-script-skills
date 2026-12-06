import fs from 'node:fs';
import path from 'node:path';

const APPS_DIR = path.resolve('../AKcelerateHQ-Template-Apps/Apps');
const REGISTRY_PATH = path.resolve('deployment/templates/deployments/registry.json');

let registry = { templates: {} };
if (fs.existsSync(REGISTRY_PATH)) {
  registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
}

function getCopyLink(id) {
  const t = registry.templates && registry.templates[id];
  return t ? `https://docs.google.com/spreadsheets/d/${t.spreadsheetId}/copy` : '';
}

const PACKS = [
{
    "folder": "01 Order Manager",
    "id": "order-manager",
    "name": "AKcelerateHQ Order Manager",
    "category": "01 Online Stores & D2C Brands",
    "keyword": "ORDERS",
    "who": "Online stores, Instagram shops, D2C brands, and marketplace sellers",
    "hook": "D2C stores losing 20-30% of sales to unconfirmed COD orders, RTO returns, and missing courier remittances",
    "pain1": "Packing fake or mistaken COD orders that get returned (RTO) with double courier freight loss",
    "pain2": "Lost in courier tracking numbers (AWBs) across multiple courier partners",
    "pain3": "Couriers collecting COD cash from customers but delaying remittance to your bank account",
    "features": [
      "Unified multi-channel order book for Shopify, WooCommerce, Instagram DMs, and WhatsApp orders",
      "1-Click COD phone/WhatsApp verification workflow before dispatch to cut RTO returns",
      "Automated courier AWB tracking and status pipeline (New → Packed → Shipped → Delivered)",
      "COD courier remittance ledger tracking collected cash owed by logistics partners",
      "RTO and customer return management with automatic stock restoration into inventory",
      "1-Click WhatsApp customer order confirmation and live dispatch tracking alerts",
      "Automated daily 8 AM store operations briefing digest for pending orders"
    ],
    "v01_title": "Cut your D2C RTO losses by 50% with COD confirmation",
    "v01_hook_en": "Did you spend ₹200 shipping a COD order only for the buyer to say \"I never ordered this\"?",
    "v01_hook_hi": "COD order ship kar diya aur delivery pe customer ne bol diya \"Maine toh order hi nahi kiya\"?",
    "v02_title": "Stop losing money to courier COD remittances",
    "v02_hook_en": "Do you know exactly how much COD cash your courier companies still owe your store?",
    "v02_hook_hi": "Courier companies ne customers se cash collect kar liya, lekin aapke bank account mein kitna aana baaki hai?",
    "v03_title": "The complete D2C store operating system in Google Sheets",
    "v03_hook_en": "Multi-channel orders, COD verification, courier tracking, RTO returns, and courier remittances in one place.",
    "v03_hook_hi": "Orders, COD confirmation, courier tracking, RTO management aur courier remittance sab ek Sheet mein."
  },
{
    "folder": "02 Enquiry & Quote Tracker",
    "id": "enquiry-quote-tracker",
    "name": "AKcelerateHQ Enquiry & Quote Tracker",
    "category": "02 Manufacturers, Traders & B2B Suppliers",
    "keyword": "ENQUIRY",
    "who": "B2B manufacturers, industrial traders, exporters, and wholesale distributors",
    "hook": "B2B suppliers losing 40% of deals because buyer enquiries on IndiaMART and TradeIndia wait hours for a reply",
    "pain1": "Buyer enquiries from portals slipping to competitors who replied 10 minutes faster",
    "pain2": "Drafting GST quotations takes hours on Excel, leading to calculation and tax rate errors",
    "pain3": "Follow-up dates forgotten, leaving warm buyers to go cold",
    "features": [
      "Unified enquiry register capturing leads from IndiaMART, TradeIndia, JustDial, website, and phone",
      "Reply speed monitor flagging any buyer enquiry waiting longer than 60 minutes",
      "Instant GST quotation builder (CGST/SGST/IGST) with HSN codes, terms, freight, and amount in words",
      "Quotation revision history keeping original reference number with version tracking",
      "Won/Lost deal analysis with loss reasons to optimize win rates by lead channel",
      "1-Click WhatsApp quotation and follow-up message generator",
      "Automated daily 9 AM salesperson digest listing leads and quotations due for call"
    ],
    "v01_title": "Reply to IndiaMART buyer leads in 5 minutes",
    "v01_hook_en": "Did your competitor win the 5-lakh machinery order just because they replied 15 minutes before you?",
    "v01_hook_hi": "IndiaMART pe 5 lakh ka enquiry aaya aur competitor ne 15 minute pehle reply karke order chheen liya?",
    "v02_title": "Create GST quotations with revisions in 60 seconds",
    "v02_hook_en": "Still creating quotes on Word or Excel and losing track when the buyer asks for a discount revision?",
    "v02_hook_hi": "Excel pe quotation banane mein ghante barbaad hote hain aur revision ke time calculation ghalat ho jaati hai?",
    "v03_title": "The complete B2B enquiry & quote system in Google Sheets",
    "v03_hook_en": "Manage multi-portal enquiries, reply speeds, itemized GST quotations, and sales follow-ups on autopilot.",
    "v03_hook_hi": "Enquiry capture, reply timer, GST quotations, revision history aur follow-up reminders ek Sheet mein."
  },
{
    "folder": "03 Property Lead & Site Visit Tracker",
    "id": "property-lead-tracker",
    "name": "AKcelerateHQ Property Lead & Site Visit Tracker",
    "category": "06 Real Estate Agents & Developers",
    "keyword": "SITEVISIT",
    "who": "Real estate agents, property brokers, and channel partner developer firms",
    "hook": "Real estate brokers missing site visits and losing buyer brokerage to competing agents",
    "pain1": "High-intent portal leads (MagicBricks, 99acres) uncontacted during peak weekend hours",
    "pain2": "Buyer preferences (BHK, budget, location) not matched against available inventory",
    "pain3": "Site visit schedules clashing with no-shows unlogged and unrecovered",
    "features": [
      "Buyer lead register tracking budget, BHK, buy/rent intent, and first-reply speed",
      "Smart property inventory matcher scoring available listings against buyer criteria",
      "Site visit scheduler with calendar clash prevention and visit outcome logging",
      "Follow-up radar with automated daily 8 AM agent digest of visits due today",
      "Deal closure & brokerage revenue ledger tracking commission percentage and collection",
      "1-Click WhatsApp property shortlist, visit confirmation, and follow-up drafts"
    ],
    "v01_title": "Stop losing home buyers between lead & site visit",
    "v01_hook_en": "Did you pay ₹1,000 for a 3-BHK portal lead only for the buyer to go with another broker?",
    "v01_hook_hi": "Property lead buy kari ₹1,000 mein lekin time pe shortlist aur site visit schedule nahi hui aur buyer chala gaya?",
    "v02_title": "Match buyer budgets to property listings instantly",
    "v02_hook_en": "A buyer calls asking for a 2-BHK under 80 lakhs. Can you pull up 5 matching listings in 10 seconds?",
    "v02_hook_hi": "Buyer ne call kiya 2-BHK 80 lakh ke andar chahiye. Kya 10 second mein 5 verified options bata sakte ho?",
    "v03_title": "The Real Estate Agency OS in Google Sheets",
    "v03_hook_en": "Track leads, match inventory, schedule site visits, collect brokerage, and automate WhatsApp updates.",
    "v03_hook_hi": "Leads, property listings, site visits, brokerage tracking aur client WhatsApp drafts sab ek Sheet mein."
  },
{
    "folder": "04 Agency Client & Retainer Manager",
    "id": "agency-client-manager",
    "name": "AKcelerateHQ Agency Client & Retainer Manager",
    "category": "03 Agencies, Consultants & B2B Services",
    "keyword": "RETAINER",
    "who": "Digital marketing agencies, social media studios, SEO consultants, and design firms",
    "hook": "Agencies bleeding profit margins to client scope creep, endless revisions, and unbilled out-of-scope work",
    "pain1": "Clients demanding \"quick extra reels\" and ad variations without paying extra overages",
    "pain2": "Creative approvals stuck in messy WhatsApp chats with no clear client sign-off",
    "pain3": "Monthly retainers invoiced late and scope deliverable counts disputed at month-end",
    "features": [
      "Retainer contract registry with monthly fees, billing cycle dates, and included deliverables",
      "Start-of-month automatic work snapshot generating monthly post/reel deliverable tasks",
      "Deliverable approval pipeline (Planned → In Progress → Review → Approved → Delivered)",
      "Client review portal link with version locking preventing post-approval scope creep",
      "Overage proposal engine for extra client requests with formal approval tracking",
      "Monthly billing draft builder combining fixed retainers and approved overages",
      "30-Day Retainer Renewal Radar alerting on expiring client contracts"
    ],
    "v01_title": "Stop doing free extra agency work for retainer clients",
    "v01_hook_en": "Did your retainer client ask for 4 extra reels this week and expect them for free?",
    "v01_hook_hi": "Retainer client ne is hafte 4 extra reels maang li aur aapki team ne free mein kaam kar diya?",
    "v02_title": "Get creative approvals with version locking in 1 click",
    "v02_hook_en": "Still chasing clients for reel approvals over messy WhatsApp chats?",
    "v02_hook_hi": "Client se post aur reel approvals lene ke liye WhatsApp pe 10 messages bhejne padte hain?",
    "v03_title": "The Digital Agency Operating System in Google Sheets",
    "v03_hook_en": "Retainers, monthly scope snapshotting, deliverable approvals, overage billing, and renewals.",
    "v03_hook_hi": "Client retainers, monthly deliverables, client approvals, overage proposals aur renewals ek Sheet mein."
  },
{
    "folder": "05 CA Practice & Compliance Tracker",
    "id": "ca-compliance-tracker",
    "name": "AKcelerateHQ CA Practice & Compliance Tracker",
    "category": "07 Freelancers, CAs & Accounting",
    "keyword": "COMPLIANCE",
    "who": "Chartered Accountants, tax practitioners, GST consultants, and corporate secretarial firms",
    "hook": "CA firms risking client statutory late penalties because GST, TDS, and Tax Audit deadlines collide",
    "pain1": "Clients failing to send bank statements and purchase invoices before statutory deadlines",
    "pain2": "Missing GSTR-3B or TDS-26Q filings resulting in ₹50/day late fees and interest penalties",
    "pain3": "Filing acknowledgement numbers (ARNs) and challan CINs scattered across emails",
    "features": [
      "Client compliance master with PAN, GSTIN, entity classification, and applicable compliance tags",
      "1-Click recurring statutory obligation generator for monthly GST and quarterly TDS with idempotency",
      "Dynamic document checklists auto-tailored by return type (GSTR-1, 3B, TDS-26Q, Tax Audit)",
      "1-Click WhatsApp document collection reminder drafts with client-specific pending lists",
      "Filing acknowledgement (ARN) & challan CIN tracking with permanent edit lock on filed returns",
      "Practice professional fee billing ledger with fee receipts and outstanding collections",
      "Statutory Due Date Radar with color-coded urgency countdown and daily 8 AM staff briefing"
    ],
    "v01_title": "Never miss a GSTR-3B or TDS filing deadline again",
    "v01_hook_en": "Did your client pay ₹50 a day in GST late fees because their documents arrived 48 hours late?",
    "v01_hook_hi": "Client ne time pe documents nahi bheje aur ₹50 daily ki GST penalty lag gayi aur galti aapke office pe aa gayi?",
    "v02_title": "Collect client tax documents on WhatsApp in 1 click",
    "v02_hook_en": "Are your articled assistants spending 3 hours every morning calling clients for bank statements?",
    "v02_hook_hi": "Articles subah se phone ghuma rahe hain client ko purchase invoices aur bank statements maangne ke liye?",
    "v03_title": "The complete CA & Tax Practice OS in Google Sheets",
    "v03_hook_en": "Client master, automated statutory obligations, document checklists, ARN locks, and practice fee billing.",
    "v03_hook_hi": "Client directory, recurring compliance generator, WhatsApp reminders, ARN tracking aur fee billing ek Sheet mein."
  },
{
    "folder": "20 Sales CRM",
    "id": "sales-crm",
    "name": "AKcelerateHQ Sales CRM",
    "category": "03 Agencies, Consultants & B2B Services",
    "keyword": "FOLLOWUP",
    "who": "B2B sales teams, agency business developers, and high-ticket consultants",
    "hook": "Sales teams losing 50% of pipeline revenue because follow-up dates slip through the cracks",
    "pain1": "Deals sitting in \"Qualified\" or \"Proposal\" stage for weeks without a follow-up touch",
    "pain2": "Pipeline forecasts based on gut feelings instead of real stage probabilities",
    "pain3": "Sales reps leaving company and taking customer conversation history with them",
    "features": [
      "Visual Deal Pipeline board from New Lead to Proposal, Negotiation, and Won/Lost",
      "Mandatory next follow-up date on every deal with automated daily morning digest",
      "Complete customer 360° activity timeline logging calls, meetings, notes, and emails",
      "Sales forecasting and win/loss cycle analytics tracking win rate by lead source",
      "Customer Lifetime Value (LTV) aggregation and CSV data export",
      "1-Click demo data seeding and role-gated admin permissions"
    ],
    "v01_title": "Never miss a sales follow-up call again",
    "v01_hook_en": "Did a 3-lakh prospect buy from your competitor simply because you forgot to call them back on Thursday?",
    "v01_hook_hi": "Client ready tha, lekin follow-up call 2 din late hui aur deal competitor le gaya?",
    "v02_title": "The Sales CRM that runs 100% inside Google Sheets",
    "v02_hook_en": "Paying thousands of dollars for Salesforce or HubSpot when your team just needs pipeline follow-ups?",
    "v02_hook_hi": "Mehenge CRMs pe har mahine hazaron kharch kar rahe ho jabki team ko sirf clean follow-ups chahiye?",
    "v03_title": "The complete Sales Pipeline & Follow-up OS in Google Sheets",
    "v03_hook_en": "Deals pipeline, daily follow-up digest, customer timeline, and win-loss metrics with zero subscriptions.",
    "v03_hook_hi": "Deals pipeline, daily 8 AM follow-up email, activities log aur win rate analytics sab ek Sheet mein."
  },
{
    "folder": "21 Appointment Booking",
    "id": "appointment-booking",
    "name": "AKcelerateHQ Appointment Booking",
    "category": "05 Clinics, Salons, Gyms & Wellness",
    "keyword": "BOOKING",
    "who": "Clinics, medical consultants, salons, therapists, and professional coaches",
    "hook": "Service businesses losing clients to double-booked appointments and missed reminder calls",
    "pain1": "Two clients booked for the same staff member at 3:00 PM due to manual calendar errors",
    "pain2": "Clients not showing up because no pre-appointment reminder was sent 24 hours prior",
    "pain3": "Rescheduling appointments over phone calls taking 15 minutes of front desk time",
    "features": [
      "Dynamic appointment scheduler with staff, service, duration, and status tracking",
      "Atomic double-booking prevention engine under server-side database locks",
      "Google Calendar synchronization and downloadable .ics calendar invite export",
      "Automated appointment reminder email engine with daily quota reservation",
      "Interactive appointment rescheduling and cancellation workflows releasing busy slots",
      "1-Click demo data seeding and customer booking history"
    ],
    "v01_title": "Zero double-bookings with automated calendar sync",
    "v01_hook_en": "Did two clients arrive at your clinic at 4 PM for the same doctor?",
    "v01_hook_hi": "Ek hi time pe do clients clinic pahunch gaye kyunki reception ne double-booking kar di?",
    "v02_title": "Automated 24-hour appointment reminders that cut no-shows",
    "v02_hook_en": "Losing 20% of your daily bookings because clients simply forgot their slot?",
    "v02_hook_hi": "Appointments book hoti hain lekin 25% log aate hi nahi kyunki unhe reminder nahi mila?",
    "v03_title": "The complete Appointment & Booking OS in Google Sheets",
    "v03_hook_en": "Dynamic slots, Google Calendar sync, automated reminders, and instant rescheduling with zero subscriptions.",
    "v03_hook_hi": "Dynamic time slots, Google Calendar sync, automated reminders aur easy rescheduling ek Sheet mein."
  },
{
    "folder": "22 Coaching Academy Manager",
    "id": "coaching-academy-manager",
    "name": "AKcelerateHQ Coaching Academy Manager",
    "category": "04 Coaching, Classes & Education",
    "keyword": "ACADEMY",
    "who": "Coaching institutes, tuition centers, dance/music academies, and exam prep academies",
    "hook": "Coaching centers losing lakhs every academic term to uncollected student fee installments",
    "pain1": "Parents delaying installment payments while student attendance goes unmonitored",
    "pain2": "Attendance marked on paper registers taking 20 minutes per batch every day",
    "pain3": "Parents asking for performance updates while exam marks sit in physical notebooks",
    "features": [
      "Academic batch registry with class schedules, assigned faculty, and capacity limits",
      "Admissions enquiry pipeline from initial walk-in to test, interview, and enrolled student",
      "1-Click atomic daily attendance marking per batch with absence threshold alerts",
      "Structured fee installment plans with automated due date tracking and receipt generation",
      "Student examination marks and grading ledger with comprehensive 360° student profile",
      "1-Click demo data seeding and role-based staff permissions"
    ],
    "v01_title": "Collect 100% of coaching fee installments on time",
    "v01_hook_en": "Are students attending classes for 3 months while their second installment is still unpaid?",
    "v01_hook_hi": "Bachhe 3 mahine se batch attend kar rahe hain lekin second installment abhi tak pending hai?",
    "v02_title": "1-Click Batch Attendance & Parent Alerts",
    "v02_hook_en": "Still taking 20 minutes of class time calling out roll numbers on a paper register?",
    "v02_hook_hi": "Paper register mein attendance lene mein roz batch ka 20 minute kharab hota hai?",
    "v03_title": "The complete Coaching & Academy OS in Google Sheets",
    "v03_hook_en": "Batches, admissions pipeline, batch attendance, fee installment plans, and student exam grades.",
    "v03_hook_hi": "Batches, admissions pipeline, attendance marking, fee installments aur exam marks sab ek Sheet mein."
  },
{
    "folder": "23 Invoice Manager",
    "id": "invoice-manager",
    "name": "AKcelerateHQ Invoice Manager",
    "category": "07 Freelancers, CAs & Accounting",
    "keyword": "BILLING",
    "who": "Freelancers, creative agencies, contractors, and B2B services providers",
    "hook": "Businesses waiting 60+ days for payment because invoices are sent late or lack GST details",
    "pain1": "Creating tax invoices on Microsoft Word or Excel with formula and rounding errors",
    "pain2": "Quotes accepted by clients not converted into invoices promptly",
    "pain3": "Overdue accounts receivable aging unnoticed until cash flow dries up",
    "features": [
      "Itemized GST tax invoices and quotations with sequential numbering (INV-XXXXXX, QUO-XXXXXX)",
      "1-Click quotation conversion auto-generating tax invoices with full line item preservation",
      "Recurring invoice scheduling for monthly retainers and recurring service contracts",
      "Accounts Receivable aging radar (0-30, 31-60, 61-90, 90+ days) and customer ledger statements",
      "Immutable payment history recording multi-mode transactions with auto-calculated balance due",
      "1-Click demo data seeding and print/PDF-ready tax invoice preview"
    ],
    "v01_title": "Get paid 2x faster with professional GST invoices",
    "v01_hook_en": "Did your client delay payment by 30 days because your Excel invoice had a GST calculation mistake?",
    "v01_hook_hi": "Excel invoice mein calculation aur tax mistake ki wajah se client ne payment 1 mahine ke liye hold kar di?",
    "v02_title": "Accounts Receivable Aging: Know who owes you money",
    "v02_hook_en": "Do you know how many invoices are currently sitting in the 60+ days overdue bracket?",
    "v02_hook_hi": "Kya aapko pata hai kitne lakh ka payment 60 din se zyada overdue chal raha hai?",
    "v03_title": "The complete Invoicing & Accounts Receivable OS in Google Sheets",
    "v03_hook_en": "Quotes, GST invoices, recurring billing, AR aging buckets, and customer payment statements.",
    "v03_hook_hi": "Quotations, GST invoices, recurring billing, receivables aging aur payment history ek Sheet mein."
  },
{
    "folder": "24 Inventory Manager",
    "id": "inventory-manager",
    "name": "AKcelerateHQ Inventory Manager",
    "category": "02 Manufacturers, Traders & B2B Suppliers",
    "keyword": "STOCK",
    "who": "Wholesale traders, distribution warehouses, retail stores, and light manufacturers",
    "hook": "Warehouses suffering stockouts of fast-moving products while dead stock ties up working capital",
    "pain1": "Discovering a best-selling item is out of stock only when a customer places an order",
    "pain2": "Purchase orders sent to suppliers on phone calls without tracking partial receipts",
    "pain3": "Physical stock on warehouse shelves never matching numbers in the spreadsheet",
    "features": [
      "Central product catalog with live stock quantities, cost valuation, and reorder thresholds",
      "Automated low-stock reorder radar with 1-click replenishment purchase order generation",
      "Supplier purchase order lifecycle (PO-XXXXX) with itemized lines and partial goods receiving",
      "Every stock adjustment logged with timestamp, reason, and quantity in StockMovements audit trail",
      "Physical stocktake audit console recording physical counts vs system stock with variance logging",
      "1-Click demo data seeding and supplier directory"
    ],
    "v01_title": "Never run out of best-selling inventory again",
    "v01_hook_en": "Customer wants 50 units right now, but your warehouse ran out yesterday without anyone knowing?",
    "v01_hook_hi": "Bada order aaya lekin warehouse mein stock khatam ho chuka tha aur kisi ko pata hi nahi chala?",
    "v02_title": "Supplier Purchase Orders & Partial Receiving on Autopilot",
    "v02_hook_en": "Supplier sent 60 units out of 100 ordered. How do you track the remaining 40 without paper chits?",
    "v02_hook_hi": "Supplier ne aadha maal bheja, baaki kab aayega kaise track karte ho bina kisi confusion ke?",
    "v03_title": "The complete Warehouse Inventory OS in Google Sheets",
    "v03_hook_en": "Live stock tracking, low-stock reorder radar, supplier POs, goods receiving, and physical stocktake audit.",
    "v03_hook_hi": "Live stock, low-stock alerts, supplier purchase orders, goods receipt aur physical stocktake ek Sheet mein."
  },
{
    "folder": "25 Password Locker",
    "id": "password-locker",
    "name": "AKcelerateHQ Password Locker",
    "category": "03 Agencies, Consultants & B2B Services",
    "keyword": "VAULT",
    "who": "Agencies, remote teams, corporate departments, and IT management teams",
    "hook": "Teams sharing company passwords in plain text over Slack, WhatsApp, and Google Docs",
    "pain1": "Former employees retaining access to sensitive client servers and social media accounts",
    "pain2": "Team members using weak, reused passwords vulnerable to credential stuffing attacks",
    "pain3": "Zero audit trail of who revealed or copied passwords when a breach occurs",
    "features": [
      "Company password vault secured with client-side and server-side encryption",
      "Department-level credential folders (Marketing, Dev, Admin, Finance, Leadership)",
      "Granular role-based access control (Super Admin, Department Admin, Member, Auditor)",
      "Comprehensive immutable audit log recording every credential view, reveal, copy, and edit",
      "Built-in cryptographically secure password generator with customizable complexity",
      "Company branding customization (custom logo, corporate name, brand colors)"
    ],
    "v01_title": "Stop sharing client passwords on WhatsApp & Slack",
    "v01_hook_en": "Are your employees sharing banking, server, and social media passwords in plain text chats?",
    "v01_hook_hi": "Kya aapki team clients ke social media aur server passwords WhatsApp chats pe share kar rahi hai?",
    "v02_title": "Know exactly who accessed which password with audit logs",
    "v02_hook_en": "If a client account gets compromised, can you prove which employee revealed the password?",
    "v02_hook_hi": "Agar client ka account hack ho jaye, toh kya aapke paas proof hai kis employee ne password dekha tha?",
    "v03_title": "The Private Company Password Vault in your Google Account",
    "v03_hook_en": "Encrypted storage, department permissions, audit trails, and custom branding with zero 1Password fees.",
    "v03_hook_hi": "Encrypted company vault, department access, complete audit log aur custom branding aapke apne Google account mein."
  },
{
    folder: '06 Recruitment Pipeline',
    id: 'recruitment-pipeline',
    name: 'AKcelerateHQ Recruitment Pipeline',
    category: '08 Recruitment & HR',
    keyword: 'HIRING',
    who: 'Staffing agencies, executive recruiters, and talent acquisition consultants',
    hook: 'Recruitment agencies losing candidate pipeline track across emails, LinkedIn DMs, and WhatsApp chats',
    pain1: 'Open job mandates forgotten or delayed while candidates slip to competitors',
    pain2: 'Interview scheduling chaos with missed links, double bookings, and zero panel feedback',
    pain3: 'Placement fees unbilled and guarantee periods expired before invoices get sent',
    features: [
      'Client company directory with agreed placement fee percentages and 90-day replacement terms',
      'Open mandate management with experience brackets, target positions count, and skill tags',
      'Candidate talent pool tracking current vs expected CTC, notice periods, and resume links',
      'Multi-stage recruitment Kanban (Sourced → Screened → Interviewing → Offered → Joined)',
      'Structured interview scheduling radar with video links and panel feedback notes',
      'Automated placement fee calculation upon candidate joining with guarantee expiry radar',
      'Placement billing pipeline tracking Pending Invoice, Invoiced, and Paid fees',
      'Automated daily 8 AM recruiter digest (recruitmentDailyDigest_) for urgent interviews'
    ],
    v01_title: 'Stop losing 8.33% placement fees on WhatsApp',
    v01_hook_en: 'You closed a senior role with an 8.33% fee, but forgot to invoice it on candidate joining date?',
    v01_hook_hi: 'Senior candidate join ho gaya, 8.33% placement fee ban gayi, lekin invoice bhejna yaad hi nahi raha?',
    v02_title: 'The entire recruitment pipeline inside Google Sheets',
    v02_hook_en: 'Still tracking 100+ candidates and client mandates across messy spreadsheets?',
    v02_hook_hi: 'Abhi bhi 100+ candidates aur job mandates ko alag-alag excel sheets mein track kar rahe ho?',
    v03_title: 'From interview to placement fee on autopilot',
    v03_hook_en: 'Schedule interviews, collect panel feedback, and track guarantee periods effortlessly.',
    v03_hook_hi: 'Interviews schedule karo, feedback collect karo aur placement fees track karo bina kisi subscription ke.'
  },
{
    folder: '07 Interior Project & Payment Tracker',
    id: 'interior-project-tracker',
    name: 'AKcelerateHQ Interior Project & Payment Tracker',
    category: '09 Interior Design, Construction & Architecture',
    keyword: 'PROJECT',
    who: 'Interior designers, architects, turnkey fit-out contractors, and renovation studios',
    hook: 'Turnkey interior projects running out of cash because stage payments were never collected on time',
    pain1: 'Clients delaying payment milestones while carpentry and electrical work proceed',
    pain2: 'Bill of Quantities (BOQ) and vendor purchases scattered across receipts and handwritten chits',
    pain3: 'Daily site progress unlogged and pre-handover snag lists leading to bitter disputes',
    features: [
      'Turnkey project registry with contract values, carpet area, and handover targets',
      'Automated 5-stage milestone payment schedule (Booking, 2D/3D Approval, Carpentry, Finishing, Handover)',
      'Staged payment requests with 1-click WhatsApp payment reminders with bank/UPI details',
      'Itemized Bill of Quantities (BOQ) tracker for materials and custom fabrication',
      'Vendor purchase orders across Plywood, Hardware, Marble, Paint, and Electricals',
      'Daily site progress logger with active trades, manpower headcount, and photo drive links',
      'Pre-handover snag list / punch list resolution with client sign-off status',
      'Automated morning 8 AM studio briefing digest (interiorDailyDigest_) for overdue stages'
    ],
    v01_title: 'Never run out of cash on turnkey interior sites',
    v01_hook_en: 'Carpentry is 80% done, but the client hasn\'t released the Stage 3 payment?',
    v01_hook_hi: 'Site pe carpentry 80% complete hai, lekin client ne Stage 3 payment abhi tak release nahi ki?',
    v02_title: 'Site progress logs & WhatsApp updates in 1 click',
    v02_hook_en: 'Clients calling 5 times a day asking "What happened on site today?"',
    v02_hook_hi: 'Clients din mein 5 baar phone karke puchte hain "Site pe aaj kya kaam hua?"',
    v03_title: 'The Interior Studio Operating System',
    v03_hook_en: 'Manage projects, milestones, BOQ materials, and snag lists in one Google Sheet.',
    v03_hook_hi: 'Projects, payment milestones, vendor POs aur snag lists sab ek Google Sheet mein manage karo.'
  },
{
    folder: '08 Travel Enquiry & Booking Tracker',
    id: 'travel-booking-tracker',
    name: 'AKcelerateHQ Travel Enquiry & Booking Tracker',
    category: '10 Travel, Events & Hospitality',
    keyword: 'TRIP',
    who: 'Travel agencies, tour operators, DMC specialists, and holiday planners',
    hook: 'Travel planners losing high-ticket holiday bookings because customized quotations take days to draft',
    pain1: 'Clients requesting custom itineraries while flight and hotel rates expire',
    pain2: 'Tracking advance deposits, mid-payments for vouchers, and final balance due manually',
    pain3: 'Passport validity and visa documents missing just 48 hours before flight departure',
    features: [
      'Holiday enquiry management with destination, travel dates, passenger pax, and budget',
      'Day-wise itinerary builder and quotation generator with net vendor costs and agency margin markup',
      '1-Click WhatsApp customized luxury holiday proposal generator',
      '1-Click quotation acceptance automatically generating confirmed booking (BKG-2026-XXX)',
      'Automated 3-stage installment payment milestones (30% Advance, 40% Mid, 30% Final Balance)',
      'Supplier purchase vouchers across Airlines, Hotels, Cabs, Activities, and DMCs with PNRs',
      'Passenger manifest document radar checking passport validity and visa approvals',
      'Automated morning 8 AM travel operations briefing (travelDailyDigest_) for upcoming trips'
    ],
    v01_title: 'Send customized holiday quotes on WhatsApp in 60 seconds',
    v01_hook_en: 'Client wants a 6-day Bali quote with flights, villas, and transfers right now?',
    v01_hook_hi: 'Client ko abhi ke abhi 6-day Bali holiday ka detailed quote aur itinerary chahiye?',
    v02_title: 'Stop chasing holiday installment payments',
    v02_hook_en: 'Vouchers need to be issued, but the client\'s 40% mid-payment is still pending?',
    v02_hook_hi: 'Hotels aur flights lock karni hain, lekin client ka second installment payment abhi tak nahi aaya?',
    v03_title: 'Complete Travel Agency OS inside Google Sheets',
    v03_hook_en: 'From holiday enquiry to itinerary quote, supplier vouchers, and payment milestones.',
    v03_hook_hi: 'Holiday enquiries se lekar itinerary quotes, hotel vouchers aur payment collections sab manage karo.'
  },
{
    folder: '09 Gym & Studio Membership Manager',
    id: 'membership-manager',
    name: 'AKcelerateHQ Gym & Studio Membership Manager',
    category: '05 Clinics, Salons, Gyms & Wellness',
    keyword: 'MEMBERS',
    who: 'Gym owners, yoga studio founders, CrossFit boxes, and fitness clubs',
    hook: 'Gyms losing 30% of revenue to expired memberships and members sharing passes at front desk',
    pain1: 'Members sneaking onto workout floors with lapsed subscriptions and expired passes',
    pain2: 'Front desk staff losing hours calculating pro-rata subscription freeze dates manually',
    pain3: 'Renewal reminders forgotten until members stop showing up entirely',
    features: [
      'Member fitness profiles with medical injury alerts, emergency contacts, and active plans',
      'Flexible membership tiers & class packs (Annual, Quarterly, Monthly, 10-Class Yoga, 24 PT Packs)',
      '1-Click Front Desk Member Check-In Console with 30-minute duplicate throttle anti-passback guard',
      'Multi-zone access verification (Main Gym Floor, CrossFit Box, Yoga Studio, Pool/Spa, PT Studio)',
      'Subscription pass freeze/suspension extension advancing expiry dates seamlessly',
      'POS fee collection ledger with GST breakdown and 1-click WhatsApp tax receipts',
      '14-Day Renewal Radar with courteous WhatsApp reminder drafts offering early-renewal bonuses',
      'Automated daily 8 AM fitness center briefing digest (membershipDailyDigest_) for expiring passes'
    ],
    v01_title: 'Stop expired members working out for free',
    v01_hook_en: 'Are members checking into your gym floor whose passes expired 3 weeks ago?',
    v01_hook_hi: 'Kya aapke gym mein aise log workout kar rahe hain jinka membership pass 3 hafte pehle expire ho chuka hai?',
    v02_title: '1-Click Front Desk Check-In Console',
    v02_hook_en: 'Still maintaining a paper register at your gym front desk?',
    v02_hook_hi: 'Gym reception pe abhi bhi pen-paper register mein entry kar rahe ho?',
    v03_title: 'Gym & Studio Membership OS in Google Sheets',
    v03_hook_en: 'Manage member check-ins, multi-tier plans, renewal radar, and automated WhatsApp receipts.',
    v03_hook_hi: 'Member check-ins, membership plans, renewal alerts aur fee receipts sab ek Sheet mein.'
  },
{
    folder: '10 Clinic & Patient Appointment Manager',
    id: 'clinic-patient-manager',
    name: 'AKcelerateHQ Clinic & Patient Appointment Manager',
    category: '05 Clinics, Salons, Gyms & Wellness',
    keyword: 'PATIENT',
    who: 'Doctors, dentists, polyclinic managers, and outpatient medical consultants',
    hook: 'Clinics overwhelmed by chaotic OPD waiting rooms, lost prescription histories, and missed follow-ups',
    pain1: 'Patients waiting 2 hours because appointment tokens collided or walk-ins clashed',
    pain2: 'Doctor unable to review past prescriptions and chronic drug allergies quickly',
    pain3: 'Post-consultation follow-up reviews completely unmonitored once patient walks out',
    features: [
      'Patient health directory with blood groups, drug allergies, chronic conditions, and emergency contacts',
      'Doctor roster with clinical specializations, consultation fees, and weekly slot schedules',
      'Live Outpatient (OPD) queue monitor tracking waiting lounge and active consultation room',
      'Automated daily doctor appointment token numbering (Token #1, Token #2) with arrival check-in',
      '1-Click WhatsApp appointment confirmation & token status updates',
      'Clinical consultation recording with vitals tracking (BP, Pulse, Temp, SpO2, Weight)',
      'Digital prescription builder with drug dosage courses, dietary advice, and lab test orders',
      '1-Click WhatsApp digital prescription and consultation fee receipt generator',
      '7-Day Clinical Follow-Up Radar tracking review dates with automated WhatsApp reminder drafts'
    ],
    v01_title: 'Never lose a patient\'s medical history again',
    v01_hook_en: 'Patient walks in after 6 months, and nobody can find their past prescription?',
    v01_hook_hi: 'Patient 6 mahine baad aaya aur purani prescription file hi nahi mil rahi?',
    v02_title: 'The OPD waiting room on autopilot',
    v02_hook_en: 'Tired of patients crowding around the clinic reception asking "How much longer?"',
    v02_hook_hi: 'Reception counter pe patients ki bheed aur har 2 minute mein "Doctor kab dekhenge?"',
    v03_title: 'Complete Outpatient Clinic OS in Google Sheets',
    v03_hook_en: 'Appointments, live tokens, clinical vitals, digital Rx, and billing in one private Google Sheet.',
    v03_hook_hi: 'Appointments, daily tokens, clinical notes, digital prescriptions aur billing sab ek Sheet mein.'
  },
{
    folder: '11 Packers & Movers Dispatch Tracker',
    id: 'logistics-dispatch-tracker',
    name: 'AKcelerateHQ Packers & Movers Dispatch Tracker',
    category: '02 Manufacturers, Traders & B2B Suppliers',
    keyword: 'DISPATCH',
    who: 'Packers & movers, intercity logistics operators, cargo transporters, and freight brokers',
    hook: 'Relocation companies dealing with frantic clients calling every 30 minutes asking "Where is the truck?"',
    pain1: 'Lost cargo inventory items leading to insurance claims and bitter client disputes',
    pain2: 'Trucks and drivers idle while dispatchers scramble through paper transit challans',
    pain3: 'Balance freight payment delayed or unpaid upon goods unloading at destination site',
    features: [
      'Consignment booking with sequential Lorry Receipt (LR) bilty numbers (LR-XXXX)',
      'Itemized household & cargo inventory lists with declared valuation and packing tags',
      '1-Click WhatsApp booking confirmation & digital bilty ready to send to clients',
      'Fleet registry tracking vehicle registration numbers, tonnage capacity, and fitness/insurance expiry dates',
      'Commercial driver roster tracking HMV licenses, mobile numbers, and active trip assignments',
      'Highway transit checkpoint logger tracking location stations, odometer readings, and transit remarks',
      '1-Click WhatsApp live transit location updates to reassuring anxious clients',
      'Proof of Delivery (POD) and unloading confirmation with recipient signature and atomic truck release',
      'Freight billing ledger tracking advance booking deposits and balance freight collected upon unloading'
    ],
    v01_title: 'Stop 50 client calls a day asking "Where is the truck?"',
    v01_hook_en: 'Intercity moving truck is stuck at toll plaza, and the client is calling non-stop?',
    v01_hook_hi: 'Truck highway pe hai aur client har 15 minute mein phone karke pooch raha hai "Samaan kab pahuchega?"',
    v02_title: 'Send digital Lorry Receipts (LR) on WhatsApp in 10 seconds',
    v02_hook_en: 'Still writing carbon-paper LR biltys by hand in your transport office?',
    v02_hook_hi: 'Transport office mein abhi bhi carbon-copy bilty book pe pen se entry kar rahe ho?',
    v03_title: 'The Transport & Logistics Operating System',
    v03_hook_en: 'Consignments, fleet dispatch, highway checkpoint updates, and POD settlement in Google Sheets.',
    v03_hook_hi: 'Consignments, truck fleet, driver trip sheets, live updates aur billing sab ek Google Sheet mein.'
  },
{
    folder: '12 Salon & Spa Appointment Manager',
    id: 'salon-spa-manager',
    name: 'AKcelerateHQ Salon & Spa Appointment Manager',
    category: '05 Clinics, Salons, Gyms & Wellness',
    keyword: 'SALON',
    who: 'Hair salons, luxury day spas, beauty parlours, and nail art studios',
    hook: 'Salons losing top stylists and revenue to double-booked chairs and walk-in waiting room chaos',
    pain1: 'High-paying clients waiting 45 minutes because their stylist was double-booked',
    pain2: 'Skin chemical and hair color allergy notes missing before chemical treatments',
    pain3: 'Prepaid service packages unrecorded with clients disputing remaining session balances',
    features: [
      'Executive Salon & Spa Radar tracking In-Service Chairs, Lounge Guests, and Today\'s Collections',
      'Client beauty profiles with hair/scalp characteristics, skin type, and chemical allergy patch test notes',
      'Categorized treatment menu across Hair Care, Skin & Facial, Hands & Feet, Body & Massage, and Makeup',
      'Stylist floor roster tracking station chairs, commission rates, and real-time floor availability',
      'Appointment scheduler with duration-based auto-end time and atomic stylist status synchronization',
      '1-Click WhatsApp appointment confirmation, upcoming reminder, and post-service feedback drafts',
      'Prepaid treatment packages & session ledger with 1-click redemption and balance tracking',
      'POS checkout billing with itemized treatments, discounts, stylist gratuity tip, and multi-mode payment'
    ],
    v01_title: 'Never double-book a senior stylist again',
    v01_hook_en: 'Your top stylist has two bridal appointments at the exact same hour on Sunday?',
    v01_hook_hi: 'Sunday peak hour pe aapke senior stylist ke do bridal appointments ek hi time pe book ho gaye?',
    v02_title: 'Track client color & skin allergies effortlessly',
    v02_hook_en: 'Applying hair bleach without knowing if the client had a scalp reaction last month?',
    v02_hook_hi: 'Client ko treatment dene se pehle pata hi nahi ki unhe skin ya scalp allergy hai?',
    v03_title: 'The Complete Salon & Spa Operating System',
    v03_hook_en: 'Appointments, stylist chair roster, prepaid package sessions, and POS checkout in Google Sheets.',
    v03_hook_hi: 'Appointments, stylist chairs, package balances aur digital receipts sab ek Sheet mein.'
  },
{
    folder: '13 Auto Garage & Service Workshop Manager',
    id: 'car-service-manager',
    name: 'AKcelerateHQ Auto Garage & Service Workshop Manager',
    category: '02 Manufacturers, Traders & B2B Suppliers',
    keyword: 'GARAGE',
    who: 'Automobile garages, car service centers, two-wheeler workshops, and auto mechanics',
    hook: 'Auto garages losing ₹50,000+ every month to untracked spare parts and customer bill disputes',
    pain1: 'Car owners disputing unauthorized extra repairs when picking up their vehicle',
    pain2: 'Mechanics installing oil filters and brake pads without updating parts stock',
    pain3: 'Vehicles ready for delivery sitting in service bays while technicians wait for work',
    features: [
      'Live 5-Bay Floor Radar tracking Hydraulic Lifts, Lube Bays, Denting/Paint, and Wash Bays',
      'Central vehicle registry with auto-lookup by registration number (MH-12-AB-1234) and odometer history',
      'Digital Job Cards (JC-YYYY-NNN) recording complaints, fuel gauge level, and promised delivery time',
      'Real-time mechanic floor status sync (Available ↔ Working on Job) linked to job card workflow',
      'Spare parts inventory with bin locations, automatic stock decrement upon addition, and low stock alerts',
      'Itemized bill builder combining parts, labour, and lubricants with customizable discounts and 18% GST',
      '1-Click WhatsApp updates: Vehicle Intake Receipt, Estimate Approval, Vehicle Ready, and Tax Invoice'
    ],
    v01_title: 'Stop customer arguments over car repair bills',
    v01_hook_en: 'Customer refusing to pay because they claimed they never authorized the brake replacement?',
    v01_hook_hi: 'Car ready hone ke baad customer bol raha hai "Maine brake pad change karne ko kab bola tha?"',
    v02_title: 'Never lose track of garage spare parts inventory',
    v02_hook_en: 'Mechanics using synthetic engine oil from the rack without logging the part?',
    v02_hook_hi: 'Workshop mein spare parts aur engine oil use ho raha hai lekin record kisi sheet mein nahi?',
    v03_title: 'Complete Auto Workshop OS inside Google Sheets',
    v03_hook_en: 'Digital job cards, live bay visualizer, spare parts decrement, and checkout tax invoicing.',
    v03_hook_hi: 'Digital job cards, bay floor visualizer, parts inventory aur GST invoice billing sab ek Sheet mein.'
  },
{
    folder: '14 Equipment & Tool Rental Tracker',
    id: 'equipment-rental-tracker',
    name: 'AKcelerateHQ Equipment & Tool Rental Tracker',
    category: '02 Manufacturers, Traders & B2B Suppliers',
    keyword: 'RENTAL',
    who: 'Equipment hire yards, power tool rental shops, scaffolding suppliers, and machinery contractors',
    hook: 'Equipment rental yards losing machines and suffering late return disputes without return inspections',
    pain1: 'Contractors keeping heavy machinery 5 days past due date without paying late penalty charges',
    pain2: 'Machines returned damaged or defective without proof of baseline handover condition',
    pain3: 'Security deposits refunded before checking overdue rental invoices and maintenance damages',
    features: [
      'Interactive Fleet Availability Board tracking Available, On Rent, Under Maintenance, and Retired assets',
      'Machinery & fleet registry with hourly/daily/weekly rates, security deposit rules, and active locks',
      'Contractor profiles with GSTIN, site addresses, ID proofs, and historical rental performance',
      'Rental agreements (RC-YYYY-NNN) with automated numbering, expected return dates, and deposits',
      'Digital return inspections assessing machine condition, calculating late fees, and routing damaged assets',
      'Tax invoicing (INV-YYYY-NNN) with rental charges, late penalties, damage fees, GST, and deposit offset',
      'Yard maintenance & service logs (MNT-001) tracking routine servicing, repairs, and mechanic notes',
      '1-Click WhatsApp drafts for Equipment Dispatch Confirmation, Return Due Reminder, and Settlement'
    ],
    v01_title: 'Stop losing money on late equipment returns',
    v01_hook_en: 'Contractor kept your excavator 4 days late, but claims they returned it on time?',
    v01_hook_hi: 'Contractor ne machine 4 din extra rakh li aur ab bol raha hai ki time pe return kiya tha?',
    v02_title: 'Digital return inspections with damage penalty assessment',
    v02_hook_en: 'Power tool returned with burnt motor, but you already refunded the security deposit?',
    v02_hook_hi: 'Contractor ko mana karna pad raha hai kyunki pata hi nahi yard mein kaunsi machine khadi hai?',
    v03_title: 'The Equipment Rental Operating System',
    v03_hook_en: 'Fleet registry, rental contracts, digital return inspections, and security deposit settlement.',
    v03_hook_hi: 'Machinery registry, rental agreements, return inspections aur deposit settlement sab ek Sheet mein.'
  },
{
    folder: '15 Legal Practice & Case Hearing Manager',
    id: 'legal-case-manager',
    name: 'AKcelerateHQ Legal Practice & Case Hearing Manager',
    category: '11 Legal, Law Firms & Corporate Compliance',
    keyword: 'LEGAL',
    who: 'Advocates, trial lawyers, law firms, legal counsels, and chamber practices',
    hook: 'Lawyers and law firms missing court hearing listings, limitation periods, and losing unbilled disbursements',
    pain1: 'High Court and District Court cause list hearings missed or unprepared',
    pain2: 'Limitation periods for appeals and petitions expiring without advance alert',
    pain3: 'Out-of-pocket court fees, process charges, and junior counsel retainers never recovered from clients',
    features: [
      'High Court & District Court case matters registry with bench, opposing counsel, and case types',
      'Daily cause list hearing diary with courtroom number, daily board item number, and stage progression',
      'Statutory limitation countdown radar tracking 30d, 15d, 7d, 2d appeal deadlines under Limitation Act 1963',
      'Out-of-pocket case disbursements tracker with status routing (Unbilled ↔ Billed)',
      'Professional legal fee note builder with automated unbilled expense aggregation and 18% GST calculation',
      '1-Click WhatsApp client updates: Hearing Notice, Outcome & Next Date, Limitation Alert, and Fee Note Receipt',
      'Automated morning 8 AM court diary briefing digest (legalDailyDigest_) with urgent limitation alerts'
    ],
    v01_title: 'Never miss a High Court cause list listing again',
    v01_hook_en: "Did your case get listed on today's cause list and you only found out at 10 AM?",
    v01_hook_hi: 'Subah 10 baje pata chalta hai ki aaj High Court mein case listed hai aur file tayyar nahi?',
    v02_title: 'Stop statutory limitation deadlines from expiring unnoticed',
    v02_hook_en: 'Did the 90-day appeal limitation lapse because no one was tracking the order certified copy date?',
    v02_hook_hi: 'Order certified copy aane ke baad 90 din ka limitation period nikal gaya aur appeal miss ho gayi?',
    v03_title: 'The complete law practice OS inside Google Sheets',
    v03_hook_en: 'Cause list diary, limitation radar, disbursement tracking, and professional fee notes.',
    v03_hook_hi: 'Court diary, cause list hearings, limitation countdown, aur professional fee notes sab ek Sheet mein.'
  },
{
    folder: '16 Photography & Studio Shoot Manager',
    id: 'photo-studio-manager',
    name: 'AKcelerateHQ Photography & Studio Shoot Manager',
    category: '12 Creative Studios, Photography & Media Production',
    keyword: 'SHOOT',
    who: 'Wedding photographers, commercial product studios, fashion photographers, and media production agencies',
    hook: 'Photography studios losing shoot dates, missing gear on location, and chasing unpaid client installments',
    pain1: 'Shoots booked without advance deposits and final high-res delivery released before full payment',
    pain2: 'Camera bodies, lenses, or speedlights forgotten during departure to distant outdoor shoots',
    pain3: 'Clients taking 3 months to select proof photos while shoot delivery deadlines stall',
    features: [
      'Shoots registry with package fees, deposit requirements, balance due, and production stages',
      'Automated 3-tier milestone payment schedule (30% Booking, 40% Shoot Day, 30% Final Delivery)',
      'Digital gear checklists with pre-departure packup verification and return security audit',
      'Location shot lists with mandatory priority tags, scene lighting notes, and styling props',
      'Proofing gallery manager with client selection locking to eliminate endless client revisions',
      'Zero-balance delivery lock preventing high-resolution file dispatch before full payment',
      '1-Click WhatsApp drafts: Booking Confirmation, Call Sheet Details, Proofing Ready, and Delivery Release',
      'Automated morning 8 AM studio briefing digest (photoDailyDigest_) with gear and call sheet radar'
    ],
    v01_title: 'Never release full-res shoot files without full payment',
    v01_hook_en: 'Did you edit 400 wedding photos and deliver them before the final 30% payment cleared?',
    v01_hook_hi: 'Shaadi ke 400 photos edit karke deliver kar diye aur final 30% payment aaj tak nahi aayi?',
    v02_title: 'Digital gear checklists before you leave for location',
    v02_hook_en: 'Arrived at a luxury fashion shoot only to realize you left the 70-200mm lens on the charging desk?',
    v02_hook_hi: 'Shoot location pahunch ke pata chala ki camera lens ya battery studio ke charging table pe hi chhoot gayi?',
    v03_title: 'The complete photography studio OS in Google Sheets',
    v03_hook_en: 'Bookings, gear packups, location shot lists, proofing gallery locks, and installment payments.',
    v03_hook_hi: 'Shoot bookings, gear checklist, shot lists, proofing selection aur payment milestones sab ek Sheet mein.'
  },
{
    folder: '17 Banquet & Catering Event Manager',
    id: 'catering-event-manager',
    name: 'AKcelerateHQ Banquet & Catering Event Manager',
    category: '10 Travel, Events & Hospitality',
    keyword: 'CATERING',
    who: 'Banquet hall managers, outdoor caterers, wedding food operators, and luxury corporate dining teams',
    hook: 'Caterers losing margins to last-minute headcount surges, kitchen ingredient waste, and chaotic midnight settlements',
    pain1: 'Guaranteed 300 pax turning into 380 plates with zero contemporaneous tracking or extra plate billing',
    pain2: 'Raw material procurement calculated on scrap paper causing massive spoiled food waste or kitchen shortages',
    pain3: 'Night-of billing arguments when exhausted wedding hosts dispute final balance amounts at midnight',
    features: [
      'Banquet events pipeline tracking contract value, guaranteed pax, actual pax, and balance due',
      'Master menu engineering with yield calculations and ingredient consumption ratios',
      'Event tasting diary capturing client taste notes, spicy/sweet preferences, and chef approvals',
      '1-Click Kitchen Prep BOM generator calculating bulk raw ingredients in kg and litres',
      'Service staff and kitchen brigade rostering with WhatsApp shift dispatch and wage tracking',
      'Night-of settlement calculator reconciling extra plates and issuing instant digital receipts',
      'Server-side balance guard enforcing zero balance due before marking contract settled',
      'Automated morning 8 AM kitchen briefing digest (cateringDailyDigest_) with daily prep schedules'
    ],
    v01_title: 'Never lose money on extra wedding plates again',
    v01_hook_en: 'Did the host guarantee 300 guests, 400 ate dinner, and you couldn\'t charge for the extra plates?',
    v01_hook_hi: 'Host ne 300 plate book kiye, shaadi mein 400 log aa gaye, aur raat ko extra plates ka bill lene mein jhagda ho gaya?',
    v02_title: 'Automated kitchen prep BOM from headcount in 1 click',
    v02_hook_en: 'Are your chefs calculating 500-guest raw materials on napkins and over-ordering 50kg paneer?',
    v02_hook_hi: 'Kya aapke bawarchi 500 logon ka raw material kagaz pe calculate karke har function mein hazaron ka samaan waste karte hain?',
    v03_title: 'The complete banquet and catering OS in Google Sheets',
    v03_hook_en: 'Banquets, recipe catalog, tasting approvals, kitchen BOM, staff roster, and midnight settlement.',
    v03_hook_hi: 'Event bookings, menu catalog, food tastings, kitchen prep orders, staff roster, aur night-of billing ek Sheet mein.'
  },
{
    folder: '18 Custom Jewellery & Made-to-Order Studio Manager',
    id: 'jewellery-order-tracker',
    name: 'AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager',
    category: '11 Manufacturing, Craft & Retail Bespoke',
    keyword: 'JEWELLERY',
    who: 'Bespoke jewellery ateliers, bridal ornament studios, made-to-order goldsmiths, and custom diamond jewelers',
    hook: 'Custom jewellery ateliers losing margins to volatile bullion rate swings, unapproved CAD casting mistakes, and karigar metal shrinkage',
    pain1: 'Gold prices jumping between booking and delivery eating away workshop profit margins',
    pain2: 'Casting expensive gold trees before client approves 3D CAD design renders resulting in scrapped pieces',
    pain3: 'Goldsmiths and setting artisans returning less gold than issued without allowed wastage accounting',
    features: [
      'Bespoke jewellery order pipeline tracking locked gold rates, making charges, and delivery dates',
      'Locked booking gold rate fixing bullion costs against daily market spikes',
      '3D CAD render review workflow with client approval signoff auto-advancing to casting',
      'Certified diamond and precious gemstone registry with GIA/IGI cert numbers and mount status',
      'Karigar precious metal ledger tracking metal issuance, returned scrap, and allowable wastage',
      'Pre-delivery weight reconciliation calculating final invoice from actual finished gold grams',
      'BIS Hallmarking HUID recording and certificate management',
      '1-Click WhatsApp client updates for booking lock, 3D CAD review, casting progress, and pickup alert',
      'Automated morning 8 AM atelier briefing digest (jewelleryDailyDigest_) with weekly deliveries'
    ],
    v01_title: 'Lock gold rates & stop losing money on custom jewellery',
    v01_hook_en: 'Did gold rates surge ₹3,000 per 10 grams after you took the custom bridal booking?',
    v01_hook_hi: 'Custom bridal jewellery book karne ke baad gold rate ₹3,000 badh gaya aur aapka saara profit margin khatam ho gaya?',
    v02_title: 'Never cast a gold piece without 3D CAD client approval',
    v02_hook_en: 'Did your karigar cast a 35-gram gold necklace only for the client to say "This isn\'t what I wanted"?',
    v02_hook_hi: 'Karigar ne 35 gram gold ka haar cast kar diya aur client bol raha hai "Mujhe design bilkul pasand nahi aaya"?',
    v03_title: 'The complete jewellery atelier OS in Google Sheets',
    v03_hook_en: 'Bespoke orders, gold rate locks, 3D CAD signoffs, gem registry, karigar metal ledger, and HUID hallmarking.',
    v03_hook_hi: 'Order booking, gold rate lock, 3D CAD approvals, karigar metal loss, gemstone registry aur BIS HUID ek Sheet mein.'
  },
{
    folder: '19 Construction Measurement & Subcontractor Billing Tracker',
    id: 'construction-billing-tracker',
    name: 'AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker',
    category: '09 Interior Design, Construction & Architecture',
    keyword: 'MEASURE',
    who: 'Civil contractors, infrastructure subcontractors, MEP specialists, and project management consultancies',
    hook: 'Civil contractors losing lakhs to disputed paper measurement books, delayed running account (RA) bills, and unrecovered retention money',
    pain1: 'Site engineers entering dimensions on physical registers leading to calculation disputes and delayed bill certifications',
    pain2: 'Running account bills delayed by weeks causing cash flow starvation for site labour payroll and material vendors',
    pain3: '5% retention money and mobilization advances incorrectly deducted or forgotten at contract handover',
    features: [
      'Site contracts & packages registry tracking work order values, retention rates, and advance recovery',
      'Digital Measurement Book (MB) with automatic volumetric formula calculation (N x L x B x D)',
      'Multi-stage MB verification workflow from site engineer entry to consultant certification',
      'Automated Running Account (RA) bill generator with 5% retention, advance recovery, and 18% GST calculation',
      'Subcontractor accounts ledger tracking certified work, advances paid, retention held, and balance payable',
      'Concrete compressive strength cube test register (7-day / 28-day MPa) with pass/fail threshold compliance',
      '1-Click WhatsApp drafts: MB Verification Notice, RA Bill Interim Certificate, and Retention Release Request',
      'Automated morning 8 AM site briefing digest (civilDailyDigest_) with uncertified bill radar'
    ],
    v01_title: 'Stop doing site measurement calculations with pencil & paper',
    v01_hook_en: 'Are your site engineers still scribbling dimensions on paper MBs while clients dispute every cubic meter?',
    v01_hook_hi: 'Kya aapke site engineers abhi bhi paper copy par MB entries kar rahe hain aur client har cubic meter par bill rok raha hai?',
    v02_title: 'Generate Running Account bills with 5% retention in 10 seconds',
    v02_hook_en: 'Do you spend 3 days calculating cumulative RA bills, 5% retention, and advance recoveries at the end of every month?',
    v02_hook_hi: 'Har mahine cumulative RA bill, 5% retention deduction aur GST calculate karne mein 3 din nikal jaate hain?',
    v03_title: 'The complete civil contractor billing system in Google Sheets',
    v03_hook_en: 'Site contracts, digital MB, RA bills, subcontractor ledgers, concrete cube tests, and WhatsApp alerts.',
    v03_hook_hi: 'Site contracts, digital Measurement Book, RA billing, subcontractor ledger, concrete cube test aur WhatsApp updates ek Sheet mein.'
  },
{
    folder: '12 Insurance Policy & Renewal Manager',
    id: 'insurance-policy-manager',
    name: 'AKcelerateHQ Insurance Policy & Renewal Manager',
    category: '03 Banking, Financial Services & Insurance (BFSI)',
    keyword: 'INSURE',
    who: 'General insurance brokers, composite financial advisors, POSP networks, health insurance agents, and corporate risk consultancies',
    hook: 'Insurance brokers and advisors losing 25% of renewal commissions every year to messy spreadsheets, missed expirations, and lapsed client policies',
    pain1: 'Clients missing policy renewal dates, resulting in immediate forfeiture of accrued No Claim Bonus (NCB up to 50%) and health continuity breaks',
    pain2: 'Tracking cashless hospital approvals and garage surveyor visits across chaotic WhatsApp chats while distressed clients call repeatedly',
    pain3: 'Losing track of carrier brokerage receivables and POSP sub-agent commission payouts across 15 different insurer portals',
    features: [
      'Master policy ledger across Health, Motor, Term Life, Fire & Burglary, and Marine Cargo lines',
      'Automated statutory math: Net Premium + 18% GST = Gross Written Premium with carrier brokerage calculation',
      'Executive policy renewal expiration radar with 60d, 30d, 15d, and 7-day critical NCB loss warning tiers',
      '1-Click renewal payment recording with automatic 1-year policy extension and audit logging',
      'End-to-end claims lifecycle processing desk from Intimated to Surveyor Appointed, Cashless Approved, and Settled',
      'Insured client portfolio management aggregating in-force policies and total annual Gross Written Premium',
      'Carrier brokerage and POSP sub-agent commission ledger with automated 40% sub-agent payout sharing'
    ],
    v01_title: 'Stop losing client renewal commissions to messy spreadsheets',
    v01_hook_en: 'Did your client\'s car policy expire last week, wiping out their 50% No Claim Bonus discount because nobody sent a reminder?',
    v01_hook_hi: 'Client ki car policy expire ho gayi aur 50% No Claim Bonus chala gaya kyunki time pe renewal reminder nahi gaya?',
    v02_title: 'Run cashless claims like a corporate TPA desk',
    v02_hook_en: 'Did a distressed client call you from hospital at midnight and you couldn\'t find their policy number or TPA desk details?',
    v02_hook_hi: 'Raat ko hospital se client ka panic call aaya aur aapko unka policy number ya TPA desk details dhoondhne mein 2 ghante lag gaye?',
    v03_title: 'The complete insurance broker cockpit in Google Sheets',
    v03_hook_en: 'Master policies, 60-day renewal radar, 1-click WhatsApp alerts, claims tracking, and POSP commission ledger in one Google Sheet.',
    v03_hook_hi: 'Master policies, 60-day renewal radar, WhatsApp alerts, cashless claims desk aur POSP commission ledger ek Google Sheet mein.'
  },
{
    folder: '13 Rental Property & Tenant Lease Manager',
    id: 'tenant-lease-manager',
    name: 'AKcelerateHQ Rental Property & Tenant Lease Manager',
    category: '05 Real Estate & Property Consultants',
    keyword: 'LEASE',
    who: 'Commercial property landlords, residential property managers, PG/co-living operators, and real estate consultancies',
    hook: 'Landlords and property managers losing track of overdue rent, delayed security deposit disputes, and unmonitored lease expiries across scattered notebooks and chat threads',
    pain1: 'Tenants delaying rent payments by weeks while landlords manually cross-check bank statements with zero visibility into unpaid arrears',
    pain2: 'Move-out disputes over security deposit deductions for damages and unpaid utility bills leading to bitter tenant arguments',
    pain3: 'Unplanned vacancies and lost rental revenue because upcoming 60-day lease expirations were completely overlooked',
    features: [
      'Multi-property and multi-unit directory across Residential 2BHK/3BHK, Commercial Offices, and Retail Showrooms',
      'Automated monthly rent roll demand generator with rent calculation, GST (commercial), and maintenance fees',
      'Partial and full rent payment recording with instant balance tracking and status transitions',
      'Security deposit management with damage and unpaid rent deduction calculator for move-out refund settlements',
      'Comprehensive maintenance request lifecycle desk tracking tickets from Reported to In Progress, Resolved, and Closed',
      'Occupancy rate, monthly rent roll potential, and MTD collection velocity KPI analytics',
      'Lease expiry countdown radar with 60-day, 30-day, and overdue renewal alert indicators'
    ],
    v01_title: 'Stop chasing overdue rent across scattered bank statements',
    v01_hook_en: 'Did your tenant delay rent by three weeks while you spent hours matching UPI transactions and manual ledger lines?',
    v01_hook_hi: 'Tenant ne rent teen hafte delay kar diya aur aap ghanton UPI transactions aur ledger match karte reh gaye?',
    v02_title: 'Zero move-out friction with automated deposit settlement math',
    v02_hook_en: 'Did a vacating tenant argue over damaged walls and unpaid utility bills because you had no itemized move-out breakdown?',
    v02_hook_hi: 'Move-out ke time wall damage aur pending bills par tenant se behas hui kyunki transparent settlement sheet nahi thi?',
    v03_title: 'The complete rental property and lease cockpit in Google Sheets',
    v03_hook_en: 'Units directory, monthly rent roll demands, deposit refunds, maintenance tickets, and WhatsApp notices in one Google Sheet.',
    v03_hook_hi: 'Properties, monthly rent roll, security deposits, maintenance tickets aur WhatsApp notices ek Google Sheet mein.'
  },
{
    folder: '14 Solar EPC Installation & AMC Maintenance Tracker',
    id: 'solar-installation-tracker',
    name: 'AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker',
    category: '02 Manufacturers, Traders & B2B Suppliers',
    keyword: 'SOLAR',
    who: 'Solar EPC contractors, rooftop solar installers, solar O&M maintenance providers, and renewable energy consultants',
    hook: 'Solar installers and EPC contractors losing weeks to delayed DISCOM net metering approvals, lost inverter serial warranties, and messy AMC panel cleaning spreadsheets',
    pain1: 'DISCOM net metering applications stalled for months because paper sanction numbers and joint inspection dates were scattered across WhatsApp chats',
    pain2: 'Customers furious when inverters break down and installers cannot find matching serial numbers or 10-year warranty certificates',
    pain3: 'Solar plants losing 30% generation output to thick dust and soiling because quarterly AMC panel washing cycles were completely forgotten',
    features: [
      'Solar rooftop and ground-mount installation project ledger tracking capacity kW, roof shadow area, and phase',
      'Automated net customer investment calculation subtracting PM Surya Ghar central and state government subsidies',
      'End-to-end DISCOM Net Metering tracker from application to sanction approval, joint inspection, and bi-directional meter sync',
      'Stage gates requiring verified DISCOM net meter synchronization serial before plant commissioning sign-off',
      'Equipment BOM and serial number barcode registry logging individual PV module batches and on-grid inverter units',
      '25-year performance warranty and 10-year inverter replacement tracking',
      'Annual Maintenance Contracts (AMC) manager with automated quarterly panel washing schedules'
    ],
    v01_title: 'Stop losing DISCOM net metering approvals in WhatsApp chats',
    v01_hook_en: 'Did your client\'s solar net metering application sit in limbo for two months because nobody followed up on DISCOM joint inspection?',
    v01_hook_hi: 'Client ki solar net meter application do mahine tak atki rahi kyunki DISCOM joint inspection ka kisi ne follow up nahi kiya?',
    v02_title: 'Instant 10-year warranty claims with serial barcode tracking',
    v02_hook_en: 'Did a customer call with a failed solar inverter and you spent three hours digging through dusty paper invoices for the serial number?',
    v02_hook_hi: 'Client ka solar inverter kharab hua aur serial number dhoondhne ke liye aapko 50 purane bills chhaan marne pade?',
    v03_title: 'The complete solar EPC and O&M cockpit in Google Sheets',
    v03_hook_en: 'Project pipeline, DISCOM net metering, equipment serial warranties, AMC cleaning schedules, and WhatsApp alerts in one Google Sheet.',
    v03_hook_hi: 'Solar projects, DISCOM net meter sync, inverter serial barcodes, AMC cleaning aur WhatsApp updates ek Google Sheet mein.'
  },
{
    folder: '15 Security Guard & Facility Staffing Manager',
    id: 'security-staffing-manager',
    name: 'AKcelerateHQ Security Guard & Facility Staffing Manager',
    category: '07 Facilities, Operations & Security Services',
    keyword: 'GUARD',
    who: 'Private security agencies, PSARA certified staffing firms, facility operations directors, and gated society security supervisors',
    hook: 'Security agencies and facility directors suffering unannounced guard absenteeism, disputed monthly shift muster rolls, PSARA non-compliance risks, and offline paper incident logs',
    pain1: 'Guards failing to report to night posts at 20:00 without reliever replacement, leaving perimeter gates unattended and triggering furious client escalations',
    pain2: 'Clients disputing monthly staffing invoices by claiming guards were absent on specific dates, stalling payments and causing payroll cash crunches',
    pain3: 'Trespassing attempts and damaged gate boom barriers recorded on paper logbooks that facility managers discover days later',
    features: [
      'Guard personnel directory with PSARA license verification, Aadhaar records, ex-serviceman status, and uniform issue tracking',
      'Client facility and protected site management with day and night post requirements and shift duration configuration',
      'Daily shift muster roll scheduling 12-hour day/night and 8-hour posts with automated reliever tracking for absent personnel',
      'Real-time attendance status tracking (Present, Late, Absent / No-Show, Reliever Deployed) with supervisor remarks',
      'Urgent security and safety incident log with severity classification (Low, Medium, High, Critical Emergency)',
      'Monthly staffing billing ledger calculating shift headcount rates, overtime adjustments, and 18% statutory GST',
      '1-click pre-filled WhatsApp communications: Daily Guard Duty Muster Roll, Critical Incident Alert, and Monthly Staffing Billing Notice'
    ],
    v01_title: 'Never get caught with an empty guard post again',
    v01_hook_en: 'Did a night shift guard fail to report at 8 PM and your perimeter boom barrier stayed completely unmanned for four hours?',
    v01_hook_hi: 'Raat 8 baje guard duty par nahi aaya aur society ka main gate char ghante tak bina security ke khula raha?',
    v02_title: 'End disputed client muster rolls and delayed staffing payments',
    v02_hook_en: 'Did your client cut 25,000 rupees from your monthly security invoice claiming your guards were absent on days they actually worked?',
    v02_hook_hi: 'Client ne monthly security billing mein se paise kaat liye yeh keh kar ki aapke guards duty par nahi the?',
    v03_title: 'The complete PSARA security guard operations desk in Google Sheets',
    v03_hook_en: 'Guard roster, shift muster rolls, reliever tracking, incident escalations, GST invoices, and WhatsApp notices in one Google Sheet.',
    v03_hook_hi: 'Guard directory, shift muster, reliever allocation, incident log aur WhatsApp updates ek Google Sheet mein.'
  }
];

function generateReelScripts(pack) {
  return `# ${pack.name} — three 60-second reels

Draft promotional scripts for template app **${pack.name}** (\`${pack.id}\`).
Keyword: **${pack.keyword}**. Category: **${pack.category}**.

> [!NOTE]
> All footage should be screen recordings of the local preview (\`localindex.html\`) using synthetic sample business data. Do not use real client names, numbers, or private financial records. Complete the real-copy checklist before posting live promotion.

---

## V01 — ${pack.v01_title}

**Cover text:** ${pack.v01_title.toUpperCase()}  
**Keyword:** ${pack.keyword}  
**Screens featured:** 01 (Executive Radar), 02 (Core Workflow), 03 (WhatsApp Draft)

| Time | Shot | English voiceover | Hinglish voiceover |
|---|---|---|---|
| 00–08 | Frustrated business owner managing operations on paper | ${pack.v01_hook_en} | ${pack.v01_hook_hi} |
| 08–20 | 01 Executive Radar with real-time KPI metrics | Here's the live Executive Radar. In one second, see all active work, pending deadlines, and today's collections. | Yeh hai live Executive Radar. Ek second mein dekho kitna kaam active hai, kaunse deadlines pending hain, aur aaj ki collections kya hain. |
| 20–32 | 02 Core operational workflow table | Track every single account, agreement, and line item with sequential numbering and automated status progression. | Har account, agreement aur transaction ko automated sequential numbering aur live status ke saath track karo. |
| 32–43 | 03 1-Click WhatsApp Draft | Tap the WhatsApp button: it instantly prepares a polished, personalized update ready to send to your client in one tap. | WhatsApp button dabao: client ke liye exact details ke saath ready message prepare ho jaata hai bina kuch type kiye. |
| 43–52 | Checkout billing & receipts | Itemize tax invoices, record payment modes, deduct deposits, and maintain clean audit records. | Itemized tax invoices generate karo, payment modes record karo aur balance ledger maintain karo. |
| 52–60 | CTA | Upgrade your business operations today. Comment **${pack.keyword}** to copy this Google Sheet template free. | Apne business ko upgrade karo. Comment karo **${pack.keyword}**, free copy link aapke DM mein mil jayega. |

---

## V02 — ${pack.v02_title}

**Cover text:** ${pack.v02_title.toUpperCase()}  
**Keyword:** ${pack.keyword}  
**Screens featured:** 02 (Directory), 03 (Active Pipeline), 04 (WhatsApp Receipts)

| Time | Shot | English voiceover | Hinglish voiceover |
|---|---|---|---|
| 00–08 | Typing same repetitive WhatsApp reminders manually | ${pack.v02_hook_en} | ${pack.v02_hook_hi} |
| 08–20 | Filtered directory with instant search | Pull up any client, vehicle, candidate, or asset record in seconds with full transaction history. | Kisi bhi client, vehicle ya asset ka pura record aur history ek second mein search karke nikalo. |
| 20–32 | Pipeline / Board visualizer | Visual boards ensure nothing slips through the cracks. Everything is organized by priority and stage. | Visual boards se koi bhi cheez miss nahi hoti. Har stage aur priority ek nazar mein clear dikhti hai. |
| 32–43 | Automated alerts and reminders | Pre-formatted alerts keep everyone aligned without endless phone calls and back-and-forth messages. | Pre-drafted alerts se bina kisi tension aur phone calls ke clients ke saath coordination smooth rehta hai. |
| 43–52 | Completed records locked safely | Finalized records are permanently locked against accidental edits or unauthorized changes. | Completed aur filed records safe rehte hain bina kisi accidental change ke dar ke. |
| 52–60 | CTA | Comment **${pack.keyword}** right now and I'll send you the direct Google Sheet copy link. | Abhi comment karo **${pack.keyword}** aur direct Google Sheet copy link apne DM mein pao. |

---

## V03 — ${pack.v03_title}

**Cover text:** ${pack.v03_title.toUpperCase()}  
**Keyword:** ${pack.keyword}  
**Screens featured:** 01 (Executive Radar), 02 (Dashboard Analytics), 03 (Branding Settings)

| Time | Shot | English voiceover | Hinglish voiceover |
|---|---|---|---|
| 00–08 | Messy whiteboard or expensive SaaS software subscription | ${pack.v03_hook_en} | ${pack.v03_hook_hi} |
| 08–20 | Google Sheet running single-page web app | Runs 100% inside your own Google Drive. No monthly per-user fees, zero subscriptions, complete privacy. | Pura system aapke apne Google Drive mein chalta hai. Zero monthly fees, zero per-user charges, 100% data privacy. |
| 20–32 | 1-Click demo seed & custom branding | Set your company name, brand colors, logo, and phone in Settings with 1 click. | Settings mein apni company ka naam, logo aur phone number daalo aur app ready. |
| 32–43 | Daily 8 AM briefing digest | The automated daily 8 AM digest briefs your team on today's tasks and upcoming deadlines. | Automated subah 8 baje ka digest aapki team ko daily priorities aur deadlines ka briefing bhejta hai. |
| 43–52 | Mobile responsive view | Works seamlessly on desktop and mobile browsers alike with dark and light themes. | Desktop aur mobile dono pe perfectly chalta hai dark mode aur modern layout ke saath. |
| 52–60 | CTA | Ready to run your business like a pro? Comment **${pack.keyword}** for the free template! | Apne business ko professionally run karna chahte ho? Comment karo **${pack.keyword}**! |
`;
}

function generateSocialKit(pack) {
  const copyLink = getCopyLink(pack.id);
  return `# Social Media Kit — ${pack.name}

All promotional copy for template app **${pack.name}** (\`${pack.id}\`).
Category: **${pack.category}**. Keyword: **${pack.keyword}**.

---

## 1. LinkedIn Post (Founder & Business Owner Angle)

**Hook:** If you run ${pack.who}, operational friction is silently killing your profit margins.

Here is what happens in almost every ${pack.who} without a dedicated operating system:

1. ${pack.pain1}.
2. ${pack.pain2}.
3. ${pack.pain3}.
4. High-value clients and revenue fall through the cracks while staff spends hours on manual follow-ups.

We built a free, full-stack business operating system inside Google Sheets tailored specifically for ${pack.who}:

${pack.features.map(f => `- **${f.split(' with ')[0].split(' tracking ')[0]}:** ${f}`).join('\n')}

Runs 100% inside your own Google Drive. No monthly per-seat SaaS subscriptions, zero third-party data tracking, complete confidentiality.

Want to copy this template for your business?
Drop a comment below with **${pack.keyword}** and I'll DM you the free Google Sheet copy link and 5-minute setup guide!

---

## 2. X (Twitter) Thread

**1/7**  
If you run ${pack.who}, managing operations on scattered WhatsApp chats, paper pads, and random spreadsheets is slowing down your growth.

Here is how to automate your entire workflow in Google Sheets for free 🧵👇

**2/7**  
The Chaos:  
- ${pack.pain1}.  
- ${pack.pain2}.  
- ${pack.pain3}.  

**3/7**  
The Solution:  
A custom Google Sheets web app that gives you an Executive Operations Radar, automated sequential IDs, and 1-click WhatsApp customer communication.

**4/7**  
Key Capabilities:  
${pack.features.slice(0, 4).map(f => `• ${f}`).join('\n')}

**5/7**  
Automated Workflows:  
${pack.features.slice(4, 7).map(f => `• ${f}`).join('\n')}

**6/7**  
Why Google Sheets?  
• 100% free — no $50/user monthly subscriptions  
• All data lives inside your own Google Drive  
• Works on phone and desktop  
• White-label: your logo, brand colors & business name  

**7/7**  
Get the free copy link:  
Reply with **${pack.keyword}** and I'll DM you the instant copy link!  
Or grab it directly here: ${copyLink}

---

## 3. Instagram DM / Comment Reply Automation

**Trigger keyword:** \`${pack.keyword}\` (or "comment ${pack.keyword}")

**Automated DM Reply:**
Hey! Thanks for commenting on the post 🙌

Here is your free Google Sheet copy link for the **${pack.name}**:
👉 ${copyLink}

How to get started in 2 minutes:
1. Open the link above and click "Make a copy"
2. In the spreadsheet menu, click: **${pack.name} → Set up database sheets** (approve Google permissions)
3. Click: **${pack.name} → Open app in dialog**
4. Go to Settings, enter your business name, and click "Load sample data" to explore!

Let me know if you have any questions setting it up!
`;
}

function generateSetupChecklist(pack) {
  const copyLink = getCopyLink(pack.id);
  return `# Real-Copy Setup Checklist — ${pack.name}

For the operator running the 5-minute real copy verification test before promoting this template.

> [!IMPORTANT]
> Always run this test from a secondary test Google account, not the template owner account (\`templates@example.com\`).

---

## 5-Minute Setup Steps

1. **Copy the Sheet**:
   - Open the template copy link in an incognito window or logged into a secondary Google account:
     [Make a copy](${copyLink})
   - Click **Make a copy**.

2. **Run First-Time Setup**:
   - In the spreadsheet menu, click:  
     \`${pack.name} → Set up database sheets\`.
   - Google will show an authorization prompt: click *Continue* → choose your account → *Advanced* → *Go to ${pack.name} (unsafe)* → *Allow*.
   - A toast will confirm: "Sheets created, you are now admin."

3. **Open App Dialog**:
   - In the spreadsheet menu, click:  
     \`${pack.name} → Open app in dialog\`.
   - The single-page web app opens directly inside the Google Sheet dialog.

4. **Verify Sample Data (Empty Business)**:
   - Navigate to **Settings** (gear icon in sidebar).
   - Enter your business name and click *Save branding*.
   - Click **Load sample data**. Confirm dialog.
   - Verify sample records load across all main tabs.

5. **Test Workflow Actions**:
   - Open a record, inspect details, edit fields, and save changes.
   - Test the primary workflow action (e.g. advance stage, dispatch, book, inspect).
   - Click the WhatsApp button to verify the draft text formats correctly (do not send to sample phone numbers).
   - In Invoicing/Billing, verify tax calculations and payment receipt logging.

6. **Verify Roles & Teammates**:
   - In the Google Sheet, inspect the \`_Users\` tab.
   - Add a second test email with role \`viewer\` or \`editor\`.
   - Confirm role gating works as expected.
`;
}

for (const pack of PACKS) {
  const dir = path.join(APPS_DIR, pack.folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'screenshots'), { recursive: true });

  fs.writeFileSync(path.join(dir, 'REEL_SCRIPTS.md'), generateReelScripts(pack));
  fs.writeFileSync(path.join(dir, 'SOCIAL_MEDIA_KIT.md'), generateSocialKit(pack));
  fs.writeFileSync(path.join(dir, 'SETUP-CHECKLIST.md'), generateSetupChecklist(pack));
  console.log(`Generated marketing pack for: ${pack.folder}`);
}

console.log('All 9 marketing content packs generated successfully!');
