# AKcelerateHQ Password Locker — Staff Guide

AKcelerateHQ Password Locker is where your company keeps its shared passwords. Open it from the link your admin shared, or from the **📌 Launchpad** tab in the AKcelerateHQ Password Locker spreadsheet. Your company may have renamed it; the sign-in page shows your company's name and logo.

## Signing in

- **Continue with Google** works if your Google account is on the approved roster.
- Or enter your **work email and vault password**. After 5 wrong attempts the account is locked for 15 minutes.
- No password yet? Ask a super admin or your department admin to set one. You can change it later under **Profile & backups**.
- Not sure who to ask? The sign-in page shows your company's support contact, if one is set.

## Finding a password

1. **Vault** lists everything you can use. Search by name, username, website or tag, or filter by department, category or sensitivity. Press `/` to jump to the search box.
2. Click a credential to open it.
3. Click the eye to **reveal** the password; it hides itself after a few seconds. Click copy to **copy** it; the clipboard is cleared automatically.

Every reveal is recorded in the audit log.

## Departments and people

- **Departments** shows every team. Open one to see its people and the credentials it owns.
- Click a person to see **every credential they can open** and how they got it: their own department, shared with their department, or shared with them directly.
- **Profile & backups → See exactly what I can open** shows the same view for yourself.

## Adding and sharing (admins and members)

- **New credential** (top right): give it a title, pick the sensitivity, and type or generate a password (⚡). Leave the password empty to have a strong one generated.
- Sensitivity levels:
  - **General / Confidential**: everyone in the department can view and edit.
  - **Restricted**: members can view; only the department admin edits.
  - **Critical**: only the department admin and super admins.
- To share, open a credential and choose **Share**. Pick a department or a person and the level: *Can view*, *Can edit* or *Full control*. Remove a share the same way.

## People administration

- **Super admins** add people (**People → Add person**). The first password is shown once after saving, so share it privately.
- On a person's page, admins can **Edit** (name, department, role), **Set password**, **Suspend** (takes effect immediately) and **Reinstate**.
- Department admins can manage members of their own department, but not other admins.

## Company profile (super admins)

**Company profile** in the sidebar controls how the app looks for everyone:

- **Company profile**: company name, legal name, address, tax ID, website, support email and phone, and the work email domain used in sign-in hints.
- **Branding**:
  - app name, tagline, brand colour and monogram;
  - logo: **Upload logo** takes a PNG, JPEG or WebP of up to 32 KB (a square image works best); a logo URL (`https://` only) is used when no logo is uploaded.
- The **Preview** shows the sign-in card as you type, and the whole app previews the colour. Nothing changes for anyone else until you press **Save company profile**; leaving the page without saving drops the preview.

## Day and night mode

Use the sun/moon button at the top to switch between **Pearl Executive Light** and **Night**. Choose **Match device** under **Profile & backups → Appearance** to follow your computer's setting. Both modes use your company's brand colour.

## Backups (super admins)

**Profile & backups → Daily database backups**: turn it on, add up to 3 email addresses, pick a time and save. The database is saved to Google Drive every day and emailed to those addresses. **Back up now** runs one immediately.
