# AKcelerateHQ Recruitment Pipeline — Product Requirements Document

## Problem Statement
Recruitment agencies, boutique search firms, and staffing consultants manage job openings, candidate profiles, and interview rounds across unstructured spreadsheets, WhatsApp threads, and email inboxes. Key challenges include:
- Unorganized candidate pipelines with missed interview follow-ups.
- Stale client submissions where candidates sit waiting for client feedback without reminders.
- Placement fee billing and candidate guarantee periods (60–90 days replacement clause) tracked by memory, resulting in delayed invoicing or uncollected fees.

## Solution
AKcelerateHQ Recruitment Pipeline provides an all-in-one Google Sheets + Apps Script workspace for talent agencies:
1. **Client Directory**: Track corporate clients, hiring managers, agreed commission percentages, and replacement guarantee terms.
2. **Mandate Management**: Openings with CTC budget brackets, experience ranges, position counts, and primary skill tags.
3. **Candidate Talent Pool**: Profiles with CTC, notice period, skill tags, and resume links.
4. **Application Pipeline**: Multi-stage tracking (Sourced → Screening → Submitted → Interviewing → Offered → Accepted → Joined).
5. **Interview Scheduling**: Structured tracking of dates, times, video call links, interviewer panel, and outcomes.
6. **Automated Placement Invoicing**: Automatic fee calculation (`offeredCtc * (feePercent / 100)`) and guarantee expiry tracking upon candidate joining.
7. **Daily Recruiter Digest**: Morning 8 AM automated briefing on today's interviews and stale submissions.

## Target Audience
- Recruitment Consultancies & Staffing Firms (1–25 recruiters).
- Independent Executive Search Consultants & Headhunters.
- In-house Talent Acquisition teams wanting a lightweight spreadsheet-backed ATS.

## Core Entities
- **Clients**: Corporate employers with commercial terms.
- **Openings**: Requisitions with requirements, budgets, and target dates.
- **Candidates**: Talent profiles with compensation and notice data.
- **Applications**: Links candidates to openings across recruitment stages.
- **Interviews**: Interview rounds, links, and evaluation results.
- **Placements**: Commercial billing records with fees, guarantee tracking, and invoice statuses.
