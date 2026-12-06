# AKcelerateHQ Enquiry & Quote Tracker — product requirements (v0.1)

## Who it is for

Small manufacturers, wholesalers and traders, India first: packaging, chemicals, machinery parts, textiles, food ingredients, building materials. They get buyer enquiries from IndiaMART, TradeIndia, JustDial and ExportersIndia, their website, calls, WhatsApp and trade fairs. One to five people answer them.

**Evidence:**
- The IndiaMART database: 2,057,154 commercial leads by industry (construction, chemicals & pharma, food & agri, packaging, IT, professional services).
- HubSpot: 12,763 "business & industrial" companies.
- Cold-email list: 1,279 business & industrial.
- An earlier AKcelerateHQ post series named "IndiaMART off-hours leads" as the pain (Drive: `AKcelerateHQ_100_Day_Final_Clean_Posts/01_IndiaMART_Off_Hours_Leads`).

## The problems

1. "IndiaMART enquiries come at night and on Sundays; by the time we call, the buyer has a quote from someone else." → a response clock on every enquiry, unanswered ones first and red after an hour, and a 09:00 digest.
2. "Quotations are typed again in Word every time, with mistakes in GST." → quotations from the product list with HSN and GST, CGST/SGST or IGST computed, amount in words, print or save as PDF.
3. "Nobody follows up after sending the quotation." → a follow-up date set automatically 2 days after sending; a follow-up list; a one-tap WhatsApp follow-up.
4. "We pay for IndiaMART and don't know if it brings orders." → win rate, reply time and order value by source; lost reasons.

## v0.1 scope (built 2026-11-12)

- **Enquiries:**
  - fields: source, received time, buyer, company, phone or e-mail, city/state, product, qty + unit, requirement;
  - priority, owner, status (New → Contacted → Quoted → Negotiation → Won / Lost / Junk), reopen;
  - the activity log, with first contact ending the response clock;
  - next follow-up; assignment to active editors and admins.
- **Quotations:**
  - numbered QT-00001; lines from the product list or custom (HSN, qty, unit, rate, GST %), freight;
  - in-state (CGST + SGST) or inter-state (IGST); validity (default 15 days); payment/delivery terms and notes;
  - draft → sent (supersedes earlier revisions; enquiry → Quoted; follow-up in 2 days) → accepted (enquiry won with the total) / rejected;
  - revisions (QT-00001-R1);
  - a printable page, escaped on the server, with business name/address/GSTIN/logo and the amount in words (INR).
- **Insights:** this week and month, average first reply (30 days), open quotation value, win rate, by-source table, lost reasons, top products.
- **Daily digest** to each owner (once a day); unassigned enquiries go to admins.
- **WhatsApp click-to-chat** texts: reply, quotation, follow-up.
- **Roles:** viewer (read), editor (work), admin (settings, sample data). Server-checked; internal tables.
- **Sample data** that cannot reach a real person.

## Not in v0.1 (deliberately)

| Not yet | Why | Path |
|---|---|---|
| IndiaMART Lead Manager / TradeIndia API pull | Per-seller API keys; field formats to confirm per account | Paid setup (`indiamart-responder` exists in the cold-email repo for reference) |
| Paste-to-parse an enquiry e-mail or SMS | Formats change; a wrong parse is worse than typing | v0.2: a CSV import with column mapping |
| Automatic WhatsApp / e-mail of the quotation | WhatsApp API needs Meta templates; e-mail needs a PDF file (Drive scope) | Paid setup, or v0.3 with the owner's scope decision |
| Proforma / tax invoice | AKcelerateHQ Invoice Manager and Invoice Generator exist | Link from a won enquiry (v0.3) |
| Price lists per customer, discounts per line | Small teams quote by hand | v0.2 if pilots ask |

## Success measures for a pilot

- The median first reply drops below an hour within two weeks.
- Every sent quotation has a follow-up date, and none are overdue for more than 2 days.
- The owner can say which portal brings orders, not just enquiries.
