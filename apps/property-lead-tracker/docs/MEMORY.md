# Property Lead & Site Visit Tracker — durable facts

- App ID `property-lead-tracker`; v0.1.0; app #11; template category real-estate; DM keyword SITEVISIT.
- Published as Preview on 2026-11-13, after the owner explicitly selected "Publish the Preview template". Public reader access and signed-out links are checked; bound source read-back matches all three local files. No setup, seeding or triggers were run on the template itself. Real-copy workflow verification is still pending. IDs and links are in the ignored registry and external content folder.
- Internal tables Leads, Visits and LeadActivities can only be changed through the product routes. Listings and Customers use shared records CRUD. All staff with viewer access can read office-wide data.
- Buy leads use Sale listings; Rent leads use Rent listings. Unavailable or archived listings cannot receive a booking or a new visit. A closed lead's pending visits are cancelled.
- Booking marks the listing Sold/Rented. Reopening a lead does not restore its listing availability automatically.
- The installable daily handler is `propertyDailyDigest_` (private to google.script.run); a lease blocks overlapping runs. Reinstall triggers if the handler name changes.
- Business time comes from doGet boot data (`timeZone`, currently Asia/Kolkata). Datetime inputs send plain wall-clock strings; date-only fields preserve their day.
- The office name uses shared `SETTING_BUSINESS_NAME`; property settings use `PROP_RERA_NUMBER` and `PROP_AGENT_PHONE`. `PROP_DIGEST_ON` deduplicates the daily notification attempt. Never rename these without a migration.
- Sample data checks all product tables plus Customers under the Db lock before writing. Use a separate empty copy for demonstrations.
- Long digests are summarised below 1,000 characters. `emailFailed` reports shared Messaging failures; daily email retry is not implemented.
- Preview runs production code on fakes. Local/browser checks do not establish Google sign-in, trigger, email or real deployment behaviour.
