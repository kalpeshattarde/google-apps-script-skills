# AKcelerateHQ Enquiry & Quote Tracker — durable facts

- Enquiries, Activities and Quotes are **internal** tables (`records.*` answers "Unknown table."). Products is plain CRUD.
- **The response clock** (`firstContactAt`, `responseMinutes`) is set once, by the first Call/WhatsApp/Email/Visit activity, a sent quotation, Negotiation or Won. Notes never count.
- **A sent quotation is immutable.** A revision is a new row with the same `number` and `revision + 1`. Sending it supersedes earlier Sent rows of that number. Only one draft revision exists at a time.
- **GST is per line, as entered** (0–40 %). In-state: CGST and SGST are half each, and the second half takes the rounding remainder so they add up exactly. Inter-state: IGST. Freight carries no GST.
- **Quotation defaults** live in `QUOTE_*` Script Properties (own routes, because the shared Settings module has a fixed key list). The business name, address, GSTIN and e-mail come from the shared Settings keys.
- **Empty date cells** read back as `''`, not `null`, through Db. Test with falsy checks.
- **The digest** reuses the shared `followup` event, once per day (`ENQ_DIGEST_ON`). An owner who is not an active editor or admin counts as unassigned, so their enquiries go to the admins.
- **Sample phones** are +91 55510 002xx (not mobile numbers).
