# Application Flows & State Machines — AKcelerateHQ Outreach OS

Comprehensive architectural blueprints, workflow state diagrams, and subsystem interactions for the AKcelerateHQ Outreach OS.

---

## 1. Complete Lead Lifecycle State Machine

Each lead in the `Master Leads` sheet transitions through deterministic states managed by `CampaignEngine.gs` and `ReplyScanner.gs`:

```mermaid
stateDiagram-v2
    [*] --> READY: Lead Imported (Lead Finder / Seed / CSV)
    READY --> PAUSED: Campaign Paused or Country Filtered
    PAUSED --> READY: Campaign Resumed
    
    READY --> SENT_1: Send Window Open & Quota Available
    
    SENT_1 --> SENT_BUMP: 3 Days Inactivity
    SENT_BUMP --> SENT_BREAKUP: 8 Days Inactivity
    SENT_BREAKUP --> CLOSED: Cadence Complete (No Response)

    SENT_1 --> REPLIED: Prospect Replies to Email 1
    SENT_BUMP --> REPLIED: Prospect Replies to Bump
    SENT_BREAKUP --> REPLIED: Prospect Replies to Breakup

    SENT_1 --> BOUNCED: 550/554 Delivery Error
    SENT_BUMP --> BOUNCED: Delivery Error
    
    SENT_1 --> UNSUBSCRIBED: Opt-Out / Stop Request
    SENT_BUMP --> UNSUBSCRIBED: Opt-Out / Stop Request
    SENT_BREAKUP --> UNSUBSCRIBED: Opt-Out / Stop Request

    READY --> DO_NOT_CONTACT: Operator Manual Flag

    REPLIED --> CALL_BOOKED: Operator sets stage (lead popup)
    CALL_BOOKED --> PILOT: Operator sets stage
    PILOT --> WON: Operator sets stage + deal value
    CALL_BOOKED --> LOST: Operator sets stage
    PILOT --> LOST: Operator sets stage
    SENT_1 --> DO_NOT_CONTACT: Operator Manual Flag
```

---

## 2. Manual Send Flow (Send Next Batch / Send Due Follow-Ups)

Nothing runs on a timer. Each dashboard button runs one pass under the script lock, follow-ups and Email 1 alike:

```mermaid
flowchart TD
    CLICK(["Operator clicks<br>Send Next Batch / Send Due Follow-Ups"]) --> LOCK{"Acquire Script Lock?<br>(30s wait)"}
    LOCK -- No --> BUSY(["'Another operation is still running'"])
    LOCK -- Yes --> PAUSED{"Paused?"}
    PAUSED -- Yes --> RELEASE["Release Lock"] --> DONE(["Result line on the dashboard"])
    PAUSED -- No --> QUOTA{"Warm-up allowance<br>left today?"}
    QUOTA -- No --> RELEASE
    QUOTA -- Yes --> PICK["Next READY lead (Email 1)<br>or due SENT_E1 / SENT_BUMP lead"]
    PICK --> TARGET{"Country and niche<br>switched on?"}
    TARGET -- No --> PICK
    TARGET -- Yes --> WINDOW{"Inside the lead's<br>local send window?"}
    WINDOW -- No --> PICK
    WINDOW -- Yes --> SEND["Send (threaded for follow-ups)<br>Hostinger Mail API or Gmail API"]
    SEND --> WRITE["Update the lead row + CampaignSends log"]
    WRITE --> BUDGET{"4.5-minute run budget<br>or batch size reached?"}
    BUDGET -- No --> PICK
    BUDGET -- Yes --> RELEASE
```

### 2b. AI Cold DM Flow (`AiWriter.gs`, click-only)

```mermaid
flowchart TD
    CLICK(["Write with AI (1 lead)<br>or AI Cold DMs (up to 25)"]) --> CONNECTED{"Model connected?"}
    CONNECTED -- No --> ERR(["'Connect an AI model first'"])
    CONNECTED -- Yes --> NEXT["Next lead"]
    NEXT --> SKIP{"Bulk run and 'DM Written By'<br>already filled?"}
    SKIP -- Yes --> NEXT
    SKIP -- No --> CAP{"AI calls left today<br>(AI_DAILY_LIMIT)?"}
    CAP -- No --> STOP(["Stop: daily AI limit reached"])
    CAP -- Yes --> CALL["Call the model with the lead's facts<br>(Claude / OpenAI / Gemini / compatible)"]
    CALL -- "API error: key, model, quota" --> STOP2(["Stop the whole run"])
    CALL --> CLEAN["Clean the reply + add signature"]
    CLEAN --> LINT{"DM rules OK?<br>under 50 words, no em dash, never 'free'"}
    LINT -- "No, first try" --> RETRY["One retry with the problems listed"] --> CLEAN
    LINT -- "No, second try" --> FAIL["Save nothing for this lead"] --> NEXT
    LINT -- Yes --> SAVE["Save DM + 'DM Written By: AI: model, date'"] --> NEXT
```

---

## 3. Dual Mail Engine Routing (Hostinger Mail vs Gmail API)

The system supports zero-compromise outbound delivery:

```mermaid
flowchart LR
    SEND["Outreach Dispatcher<br>(CampaignEngine.gs)"] --> ROUTE{"Hostinger Mail<br>Token Configured?"}
    
    ROUTE -- Yes --> HOSTINGER["Hostinger Mail API<br>(sender@example.com)"]
    HOSTINGER --> THREAD_H["inReplyTo Header<br>(Preserves Thread)"]
    THREAD_H --> OUT_H["Delivered via Hostinger MX"]
    
    ROUTE -- No --> GMAIL["Google Workspace / Gmail API<br>(Gmail.Users.Messages.send)"]
    GMAIL --> THREAD_G["RFC 2822 MIME Headers<br>(In-Reply-To + References)"]
    THREAD_G --> OUT_G["Delivered via Google MX"]
```

---

## 4. Two-Way Reply Scanner & Inbox Synchronization

Every execution of `scanReplies_()` scans inbound mailboxes to protect leads from being bumped after they answer:

```mermaid
flowchart TD
    SCAN_START(["Reply Scan Initiated"]) --> QUERY["Query Inbox<br>(Subject match & Message-ID)"]
    QUERY --> MSG_LOOP["Iterate Inbound Messages"]
    
    MSG_LOOP --> STRIP["stripQuotedReply_()<br>Remove '> On Nov 3...' & Signatures"]
    STRIP --> CLASSIFY{"Classify Clean Text"}
    
    CLASSIFY -- "Unsubscribe / Remove" --> UN_SUB["Mark UNSUBSCRIBED<br>Cancel all future sends"]
    CLASSIFY -- "Bounce / 550 / Mailer-Daemon" --> BOUNCE["Mark BOUNCED<br>Log error reason"]
    CLASSIFY -- "Interested / Call / Pricing" --> INTERESTED["Mark REPLIED (Interested)<br>Queue for 1-Click Answer"]
    CLASSIFY -- "Not Interested / No" --> SAID_NO["Mark REPLIED (Said No)<br>Stop follow-up cadence"]
    CLASSIFY -- "Out of Office / Auto-reply" --> IGNORE["Keep Active<br>(Do not count as human reply)"]
    
    INTERESTED --> NOTIFY["Add to Morning Digest<br>Update WebApp Dashboard"]
    SAID_NO --> NOTIFY
```

---

## 5. Lead Finder Discovery & Import Flow

The offline-ready `lead-finder` module connects directly to the campaign Google Sheet:

```mermaid
sequenceDiagram
    autonumber
    actor Operator as Marketing Operator
    participant UI as Lead Finder Web UI (Port 3000)
    participant Server as Express Server (server.js)
    participant GAS as Apps Script Web App (doGet/doPost)
    participant Sheet as Master Leads Google Sheet

    Operator->>UI: Filter IndiaMart Leads (Industry, State, Paid Tier)
    UI->>Server: GET /api/leads?filters...
    Server->>UI: Filtered Leads JSON (Scored & Formatted)
    
    Operator->>UI: Click "Import to Campaign Sheet"
    UI->>Server: POST /api/campaign/import (Private Key + Lead IDs)
    Server->>GAS: POST /exec?action=lead_finder_import&key=...
    GAS->>Sheet: Check Duplicates by Email/Domain
    GAS->>Sheet: Append Rows with READY status & Research Dossier
    GAS-->>Server: { success: true, imported: 45, duplicates: 3 }
    Server-->>UI: Realtime Success Toast & Updated Badges
```

---

## 6. Digest Sweep (button, or the optional daily schedule)

`runDailySweep_()` runs when you click **Sweep + Digest**, or once a day at `DIGEST_HOUR` if you scheduled the daily digest (the only trigger the project can have). It scans replies, sends due follow-ups, then:

```mermaid
flowchart TD
    DIGEST_START(["Sweep + Digest click<br>or optional daily trigger"]) --> AGGREGATE["Aggregate 24-Hour Metrics:<br>- Replies received (Interested vs Said No)<br>- Outbound emails sent<br>- Remaining daily allowance<br>- Bounces and unsubscribes"]
    AGGREGATE --> FORMAT_HTML["Generate High-Conversion HTML Digest Email"]
    FORMAT_HTML --> SEND_DIGEST["Send via MailApp to Script Owner"]
    SEND_DIGEST --> WRITE_LOG["Update System Activity Log"]
```
