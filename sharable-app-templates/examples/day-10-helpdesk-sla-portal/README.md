# Day 10: Customer Support SLA Helpdesk & Ticket Portal

A self-contained, container-bound Google Apps Script business application template for customer support ticketing, SLA deadline tracking, agent assignments, and customer communication threads.

> **Who can do what (checked on the server for every call).** Customers — anyone who opens the web app link, signed in or not — can open a ticket and then read and answer **their own** ticket with its number and the private access key they get once. Agents — the people listed as `Active` in the `Agents` sheet, identified by their signed-in Google account — see the queue, full threads with internal notes, reply, assign and resolve. Setup adds you (the owner) as the first agent. Nothing else is reachable without an agent account, including through `doPost`.

Shared via 1-click **"Make a copy"** link:
`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/copy`

---

## 1. Features

- **Business-Hours SLA Engine (`HelpdeskService.gs`)**:
  - Deterministic SLA deadline calculation strictly within operating hours (09:00 AM – 06:00 PM).
  - Skips non-working days (weekends) so tickets filed Friday afternoon roll over cleanly to Monday morning.
  - Priority matrices: P1 (1h response / 4h resolution), P2 (2h / 8h), P3 (4h / 24h), P4 (8h / 48h).
  - Real-time SLA breach detection and remaining-time countdown indicators.
- **Support Queue & Detail Thread (`Index.html`)**:
  - Two-column responsive layout with queue filtering by status and priority.
  - Conversation thread with distinct styles for customer replies, agent answers, and private internal notes.
  - 1-click agent assignment (to an active agent from the `Agents` sheet), status escalation and resolution.
  - Customer view for everyone else: a request form (topic, subject, message) and "Follow a request" with the ticket number and access key. Customers never see internal notes, other tickets or the queue; priority and assignee come from the topic's defaults.
- **Anti-Collision Concurrency Guard**:
  - `LockService(10000)` lock on every write (ticket creation, messages, assignment, resolution).
  - Ticket numbers come from a counter in Script Properties (`HD_TICKET_SEQ`), so a deleted row never brings a number back; setup continues after the highest number already in the sheet.
  - The public form allows 5 requests per email address and 100 in total per 10 minutes (CacheService).
- **Multi-Account Session Defense**:
  - Primary launcher via Google Sheets modal dialog (`showModalDialog`), completely immune to Google multi-account cookie clash.
  - Web App deployment option (`Execute as: Me`, `Anyone`) for the customer link. With that setting Google does not tell the script who a visitor is (`Session.getActiveUser()` is blank for anonymous visitors and usually for accounts outside your Workspace domain), so **agents work from the in-sheet launcher**; a domain deployment ("Anyone within <your domain>") also identifies agents in the web app.
- **Business hours** are 09:00–18:00, Monday–Friday, read with the runtime's local time. Apps Script is commonly observed to run in the script's time zone (`appsscript.json` → `timeZone`) — Unverified; check one deadline on your account after setup.

---

## 2. Data Dictionary

### `Tickets` Sheet
| Column | Type | Description |
|---|---|---|
| `id` | String | Internal unique identifier (`TKT_<uuid>`) |
| `ticketNumber` | String | Sequential ticket ID (`TKT-YYYY-XXXX`) |
| `subject` | String | Ticket title / issue summary |
| `customerName` | String | Customer full name |
| `customerEmail` | String | Customer contact email |
| `priority` | String | `P1`, `P2`, `P3`, or `P4` |
| `category` | String | `Bug / Technical Issue`, `Billing`, `Product Question`, `Feature Request` |
| `status` | String | `Open`, `In Progress`, `Waiting Customer`, `Resolved`, `Closed` |
| `assignedTo` | String | Agent assigned to handle the ticket |
| `slaFirstResponse` | ISO Timestamp | Target first response deadline |
| `slaResolution` | ISO Timestamp | Target resolution deadline |
| `firstRespondedAt` | ISO Timestamp | Actual first response timestamp |
| `resolvedAt` | ISO Timestamp | Actual resolution timestamp |
| `closedAt` | ISO Timestamp | Ticket close timestamp |
| `csatRating` | Integer | Customer satisfaction rating (1–5) |
| `createdAt` | ISO Timestamp | Ticket creation timestamp |
| `accessKeyHash` | String | SHA-256 of the customer's access key (the key itself is shown once and never stored) |

### `Messages` Sheet
| Column | Type | Description |
|---|---|---|
| `id` | String | Message ID (`MSG_<uuid>`) |
| `ticketId` | String | Associated ticket ID |
| `sender` | String | Sender name |
| `senderType` | String | `customer` or `agent` |
| `body` | String | Message text content |
| `isInternal` | Boolean | `true` if private agent note, `false` if customer-facing |
| `createdAt` | ISO Timestamp | Message timestamp |

---

## 3. 1-Click Setup

1. Make a copy of the Google Sheet.
2. In the sheet menu, click `🎧 Support Helpdesk → ⚡ 1-Click Master Auto-Setup`.
3. Authorize the required Apps Script permissions.
4. Click `🎧 Support Helpdesk → Launch Helpdesk (In-Sheet)` to open the agent console (setup made you an agent).
5. Add teammates as rows in the `Agents` sheet (`status` = `Active`, `email` = the Google account they sign in with). The three sample agents use `example.com` addresses: they only fill the assignee list and can never sign in.
6. Optional customer link: **Deploy → New deployment → Web app**, `Execute as: Me`, `Who has access: Anyone`. Share that `/exec` link with customers; they get the request form and "Follow a request", nothing else.

If you set up an earlier version of this template, run the auto-setup again: it adds the `accessKeyHash` column. Tickets created before that have no key; answer those customers by email.
