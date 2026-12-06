# Lead Finder

A local web app for picking the best leads out of the IndiaMart export (2,057,154 leads in
`IndiaMart 4 Cr/By_Industry/*.csv`) and adding them to the cold email campaign, each with
IndiaMart-specific copy (opener "came across {company} on IndiaMart…", enquiry replies and
quotation follow-ups, plus the pilot offer).

```powershell
npm run finder        # then open http://localhost:4500
```

## Using it

1. **Filter.** Pick industries, keywords, states or cities, email quality and the quality boxes,
   then press **Search**. One industry takes a few seconds; all 2 million leads take under a minute.
   Results are sorted by a quality score from 0 to 12:

   | Signal | Points |
   |---|---|
   | Paid IndiaMart member | 3 |
   | Email verified by IndiaMart | 2 |
   | Company email address (not Gmail, Yahoo and so on) | 2 |
   | Website | 1 |
   | Contact name | 1 |
   | Owner, Director or Founder | 1 |
   | Mobile verified | 1 |
   | Product or description given | 1 |

2. **Check.** **✉ Preview** shows the exact Email 1, Bump and Cold DM that lead would get.
3. **Use.** Tick leads, then choose:
   - **Export CSV** to work with them yourself.
   - **Add to campaign**, which writes them into the live Master Leads sheet as READY. They
     are then emailed under the usual rules: test mode, daily allowance, each lead's send window
     and the dashboard's "Who gets emails" switches.

## Connecting the campaign

Click **🔗 Connect campaign** and paste your private dashboard link. You get it from the leads
Google Sheet: **⚡ AKcelerateHQ Outreach → 🔗 Dashboard Link**.

- The link is saved in `lead-finder/config.json`, which git ignores.
- Once connected, every search skips anyone already in the campaign, matched by email or mobile, and anyone on the campaign's never-contact list (whole domains included, e.g. `competitor.com` also hides `mail.competitor.com`). Leads added to the campaign also skip that list on import.
- If you reset the dashboard link in the Sheet, paste the new one here.

## Where the data is

- By default the finder reads `Downloads/IndiaMart 4 Cr`. To use another folder, set
  `"dataDir"` in `lead-finder/config.json`.
- The data files are only read, never run.
- Other lead lists (LinkedIn, Shopify, HubSpot) can be added as extra sources once they're
  on this PC.
