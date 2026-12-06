# MEMORY — CA Practice & Compliance Tracker

## Core Facts
- **App ID:** `ca-compliance-tracker`
- **Product Name:** `AKcelerateHQ CA Practice & Compliance Tracker`
- **Primary Color:** `#0f766e` (Teal)
- **Menu Label:** `Compliance`
- **Target Audience:** Chartered Accountants, Tax Advocates, Accounting Firms, GST Practitioners in India.
- **Key Tables:** `Clients`, `Filings`, `ChecklistItems`, `PracticeEvents`, `Customers`, `Attendance`, `Notifications`, `Credentials`, `Sessions`, `Users`.
- **Key Composite Key:** `periodKey = clientId + '#' + returnType + '#' + period` (strictly unique, ensures idempotent generation).
- **Automation:** `complianceDailyDigest_` runs at 8 AM daily, checks urgent filings (due <= today + 3 days), notifies staff via `NotificationsModule.notify`.
- **Offline Preview:** Local preview at `apps/ca-compliance-tracker/localindex.html` simulates all GAS globals and persists in-memory state.
