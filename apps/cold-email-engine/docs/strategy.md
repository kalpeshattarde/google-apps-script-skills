# AKcelerateHQ — Deep Lead Research & Multi-Channel Outreach Playbook
**Module:** `apps/cold-email-engine/` · [google-apps-script-skills](https://github.com/kalpeshattarde/google-apps-script-skills)

---

## 1. Deep Lead Research Methodology

Rather than blasting identical templates, our enrichment engine evaluates each lead across **4 distinct intelligence vectors**:

```mermaid
flowchart TD
    LEAD["Raw Lead Record<br>(6,348 Leads)"] --> V1["Vector 1: Reputation & Reviews<br>Google Maps Rating, Review count, Location"]
    LEAD --> V2["Vector 2: Store & Domain Analysis<br>Detected Brand Niche, Products, Store Tech"]
    LEAD --> V3["Vector 3: Existing Operational Notes<br>What they do, Products, Modules to quote"]
    LEAD --> V4["Vector 4: Operational Bottleneck<br>Lead response lag, Inventory sync, Manual quotes"]

    V1 --> SYNTH["Lead Research Dossier<br>+ Specific Anchor Hook"]
    V2 --> SYNTH
    V3 --> SYNTH
    V4 --> SYNTH

    SYNTH --> OUT1["Hyper-Personalized Cold DM<br>(LinkedIn / IG / WhatsApp)"]
    SYNTH --> OUT2["Researched Cold Email<br>(Primary Inbox Hook)"]
```

### The 4 Research Vectors Explained:

1. **Reputation & Review Intelligence (Local SMBs & Real Estate):**
   * *Data Anchor:* Rating and review count (e.g. `4.9★ across 226 Google reviews in Tilak Nagar`).
   * *Psychological Hook:* Proves you know they have high customer volume. High volume always leads to 15–20% of portal inquiries getting answered late or missed on WhatsApp.
2. **Domain & Brand Niche Deduction (D2C & E-Commerce Brands):**
   * *Data Anchor:* Exact product focus extracted from store domain (e.g. `zarvokids.com` $\to$ kids apparel; `velvetfume.com` $\to$ fragrances & perfumes; `saffronspoons.com` $\to$ gourmet food).
   * *Psychological Hook:* References their specific product catalog, making it feel like the sender personally browsed their shop.
3. **Operational Model (B2B Agencies & Recruiters):**
   * *Data Anchor:* Modules and fit signals (e.g. candidate pipelines, client retainers, proposal approvals).
   * *Psychological Hook:* Pinpoints the exact friction of paying for expensive CRM/ATS tools while still juggling spreadsheets.
4. **Physical Geography & Founder Name:**
   * Uses real founder names where available, and falls back gracefully to high-status casual openers when unlisted.

---

## 2. Multi-Channel Outreach: Cold Email vs Cold DM

| Feature | Cold Email (Desktop/Inbox) | Cold DM (LinkedIn / Instagram / WhatsApp) |
| :--- | :--- | :--- |
| **Length** | 100–120 words | Under 50 words (Mobile friendly) |
| **Tone** | Casual, builder-to-founder | Ultra-short, peer-to-peer ping |
| **Anchor** | Specific operational observation | Quick 1-line reference (`saw your kids apparel line at zarvokids`) |
| **Call to Action** | *"tell me a time... even 5 minutes is enough"* | *"got 5 mins this week to chat through the bottleneck?"* |
| **Platform** | Gmail, Workspace, Instantly, Smartlead | LinkedIn InMail, IG DM, WhatsApp |

---

## 3. The 45-Word Hyper-Personalized Cold DM

This format is generated for enriched lead sheets (real lead data: kept outside this repository, see [MIGRATION.md](MIGRATION.md)) and featured in the **⚡ Cold DM** tab of [AKcelerateHQ-Cold-Email-Portal.html](../portal/AKcelerateHQ-Cold-Email-Portal.html):

### Example A: D2C Fashion Brand
> **hey there — saw what you guys are building with kids apparel & products at zarvokids.com.**
> 
> noticed businesses in your space usually bleed 10-15 hrs a week to updating order statuses across messy sheets and chasing customer queries.
> 
> i'm an AI automation engineer & built an automated Business OS (connects leads, orders & WhatsApp directly to Google Sheets). saves serious time and cash without bloated software fees. and i'm damn sure i can do the same for Puneet Apparels.
> 
> got 5 mins this week to chat through the bottleneck?
> 
> Alex Morgan  
> example.com

### Example B: Real Estate Agency with High Reviews
> **hey — saw your 4.9★ rating (226 reviews) on Google in Shell Colony Rd.**
> 
> noticed businesses in your space usually bleed 10-15 hrs a week to leads going cold from slow response and chasing site visits manually.
> 
> i'm an AI automation engineer & built an automated Business OS (connects leads, orders & WhatsApp directly to Google Sheets). saves serious time and cash without clunky software subscriptions. and i'm damn sure i can do the same for Shivom Real Estate Agency.
> 
> got 5 mins this week to chat through the bottleneck?
> 
> Alex Morgan  
> example.com

---

## 4. The 2-Branch Follow-Up Decision Tree

When sending these DMs or emails, manage replies through two dedicated branches:

### Branch 1: If They Want to Know More ("Tell me more", "How does it work?", "Send info")
> **hey {{First_Name}},**
> 
> appreciate you getting back to me.
> 
> in short: we build custom "Business OS" setups tailored to how {{Company_Name}} actually operates. instead of forcing you onto expensive software with per-seat monthly fees:
> 
> 1. we connect your existing flow (forms, meta ads, whatsapp, and google sheets) via custom automation & apis.
> 2. your team gets instant alerts, auto-generated records, and zero manual data re-entry.
> 3. it's a fixed-scope, one-time build that runs in your own workspace — you own 100% of the system.
> 
> you can check out a few systems i've engineered here:
> - portfolio & case studies: https://example.com/portfolio
> - company breakdown: https://example.com/
> 
> what does your current workflow for {{example_pain}} look like right now? or if easier, what's a good number to jump on a quick 5-min diagnostic call?
> 
> cheers,  
> **Alex Morgan**  
> +91 55500 12345

---

### Branch 2: If They Say "No / Not Interested / Bad Timing"
> **hey {{First_Name}},**
> 
> totally respect the honesty and quick response. zero worries at all.
> 
> won't bug you again. if {{Company_Name}} ever hits operational bottlenecks or wants to automate internal workflows down the road, you can see our work anytime at example.com.
> 
> wishing you and {{Company_Name}} all the best!
> 
> cheers,  
> **Alex**

---

## 5. Execution Workflow

1. **For WhatsApp (1,820 leads with phone numbers):**
   * In [AKcelerateHQ-Cold-Email-Portal.html](../portal/AKcelerateHQ-Cold-Email-Portal.html), click **"💬 Send as WhatsApp DM"** or **"💬 WhatsApp DM (Auto-filled)"**.
   * It opens WhatsApp web/app with the exact personalized 45-word DM already typed in!
2. **For LinkedIn / Instagram / Twitter DMs:**
   * Search the company name, click **"📋 Copy Cold DM"**, and paste into their LinkedIn message or Instagram DM.
3. **For Email (5,610 verified emails):**
   * Switch to the **1. Cold Email** tab or use the prefilled **"✉️ Open in Gmail / Mail App"** button.
   * Or upload `Combined_All_Leads_Final.xlsx` (kept outside this repository) directly into Instantly / Smartlead using the new column `Email 1 Body`.
