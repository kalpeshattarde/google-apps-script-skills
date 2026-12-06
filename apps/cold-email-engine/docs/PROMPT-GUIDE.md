# Operational Prompt Guide & Templates — AKcelerateHQ Outreach OS

Actionable prompts and operational templates for human marketers, sales operators, and AI coding assistants running campaigns, generating copy, and managing outreach with the **AKcelerateHQ Outreach OS**.

---

## 1. Prompts for AI Coding Assistants

### Prompt A: Adding a New Industry Niche to `lib/copywriter.js`
Use this prompt when expanding the outreach engine to target a new vertical:

```markdown
Please add a new industry niche handler to `lib/copywriter.js`:
- Niche Name: [e.g., Dental Clinics & Healthcare SMBs]
- Target Prospect: [e.g., Clinic Directors, Lead Dentists]
- Key Pain Point: [e.g., High patient no-show rate, manual appointment booking on WhatsApp]
- Real Workflow Pilot Offer: [e.g., 2-week WhatsApp automated reminder & instant rescheduling pilot]
- Rules:
  1. No em dashes (—).
  2. Keep Email 1 under 115 words.
  3. Generate: Email 1 Subject, Email 1 Body, Bump (3 days), Breakup (8 days), Want More Info branch, Said No branch, and Cold DM (under 50 words).
  4. Ensure `npm test` passes all tests without linting errors.
```

---

### Prompt B: Investigating Deliverability or Threading Issues
```markdown
Review `src/Mailer.gs` and `HostingerMail.gs`:
- Verify that `In-Reply-To` and `References` RFC 2822 headers contain exact message IDs wrapped in angle brackets `<>`.
- Check that `threadId` is passed to `Gmail.Users.Messages.send()`.
- Validate that the reply scanner correctly strips quoted history using `stripQuotedReply_()` before evaluating intent.
- Run `npm test` to verify mock threading tests pass.
```

---

## 2. Operator Prompts for Campaign Execution

### Prompt C: Generating Follow-Up Proposal for an "Interested" Reply
When a prospect replies "Send me details" or "What does this pilot involve?":

```markdown
Act as Alex Morgan (AI Automation Engineer, Example Studio).
Prospect details:
- Company: [e.g., Vardhman Precision Tools]
- Contact: [e.g., Mr. Amit Jain]
- Inbound Reply Snippet: "[Paste reply snippet here]"
- Lead Dossier: "[Paste dossier summary from Master Leads]"

Draft a concise, high-credibility response (under 120 words):
1. Acknowledge their specific product/operation.
2. Outline the 3 exact steps of the workflow pilot:
   - Step 1: 15-min workflow review to map their exact bottleneck.
   - Step 2: We configure the automation on their test data (zero disruption).
   - Step 3: Run side-by-side for 7 days to measure saved hours and faster quote turnaround.
3. Include the sender's booking link or phone placeholder: +91 55500 12345.
4. Keep tone confident, direct, and builder-to-founder. No fluff or aggressive sales pressure.
```

---

### Prompt D: Crafting a High-Conversion WhatsApp Direct Message
When reaching out to high-priority leads with verified mobile numbers:

```markdown
Draft an ultra-short WhatsApp DM (under 40 words) for:
- Contact Name: [e.g., Suresh Patel]
- Business: [e.g., Shree Krishna Packaging]
- Signal: [e.g., 4.9 stars across 180 Google reviews]

Requirements:
- Casual, peer-to-peer tone.
- Reference their strong Google Maps reputation.
- Note how high review volume usually causes missed lead inquiries after business hours.
- Ask if they'd be open to seeing how other manufacturers automate 24/7 instant WhatsApp catalog replies.
```
