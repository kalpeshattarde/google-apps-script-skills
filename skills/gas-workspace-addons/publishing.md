# Publishing an Apps Script add-on (Marketplace and OAuth verification)

Reference for the gas-workspace-addons skill. Everything here was checked on Google's pages on 2026-10-22 (sources at the end; keys in `catalog/src/docs.mjs`). The kit does not automate any of it. Items marked **unverified** are not stated on those pages: check them with Google before you promise a date.

## 1. Decide first: private or public — it is permanent

| | **Private** | **Public** |
|---|---|---|
| Who can find and install | "Only people within your domain" | Anyone, including other organisations |
| Google's app review | None: "published right away" | Yes: "typically takes several days"; approved apps are published automatically |
| OAuth verification | Not needed when the script's owner and users are in the same Workspace domain (`gasClientVerification`); internal-only apps skip the unverified-app screen and the 100-user cap (`oauthVerificationExempt`) | Needed before publishing if the add-on uses sensitive or restricted scopes ("add-ons … must be verified prior to publishing") |
| Change later | **No.** "App visibility, once set as public or private, is permanent and cannot be changed." | **No** |

Unverified: whether a private add-on must still pass OAuth verification. The client-verification page says add-ons "must be verified prior to publishing" without separating private from public. Start private for your own organisation. Make a separate public listing only when other organisations need it.

## 2. Before you publish

1. **Standard Cloud project.** You can't publish from the default project (`addOnPublish`), and "published apps can't share Cloud projects with other apps" (`gasCloudProjects`). In the editor: Project Settings → Google Cloud Project → **Change project** → project number → **Set project**. You can't switch back, and users must authorise again.
2. **OAuth consent screen** in that project (APIs & Services → Credentials → Configure consent screen). The app name must match the Marketplace listing name.
   - For a **public** listing, the user type must not be Internal and the publishing status must not be Testing. Google names both as common rejection reasons (`marketplaceReview`).
3. **Scopes.** List every scope the code uses in `appsscript.json` `oauthScopes` (the editor's Overview page shows them). Enter the same list in the consent screen and in the Marketplace SDK. Use the narrowest scopes that work: `gas-auth-security`, and `tools/create-app.mjs` computes them.
4. **A versioned deployment.** Deploy → Manage deployments, then copy the **deployment ID**. A Workspace add-on is published by deployment ID. Editor add-ons use the script ID plus a version number instead.
5. **Test** with Deploy → Test deployments → Install, in every host the manifest declares.

## 3. Marketplace SDK (in the same Cloud project)

Enable the **Google Workspace Marketplace SDK**, not the API (`marketplaceSdk`).

**App Configuration:**
- **App visibility:** Public or Private. This is permanent; see section 1.
- **Installation settings:** "Individual + Admin Install" (default) or "Admin Only Install".
- **App Integrations:** at least one; choose Google Workspace add-on and paste the **deployment ID**.
- **OAuth Scopes:** the complete list, matching the consent screen and the manifest.
- **Developer Information:** name, email, website, trader status. A mailing address is required for traders.
- Then **Save Draft**.

**Store Listing** (`marketplaceListing`):
- **Text:**
  - Application name: 50 characters or fewer, the same as the consent screen, and without the word "Google".
  - Short description: 200 characters.
  - Detailed description: under 16,000 characters.
  - Category.
- **Graphics:**
  - Icons of 32 × 32 and 128 × 128 px: square, in colour, transparent background.
  - Card banner of 220 × 140 px.
  - 1–10 screenshots: 1280 × 800 recommended, full bleed.
- **Links (required):** terms of service, privacy policy, support. Every link must point to the right page; a privacy-policy link to a support page is a named rejection reason.
- **Test account:** if the add-on needs an account on your system, give Google's reviewers one.
- Then **Submit For Review**. Private listings are published at once.

## 4. OAuth verification (public apps with sensitive or restricted scopes)

- **When it's needed:** "Apps that request access to scopes categorized as sensitive or restricted must complete Google's OAuth app verification before being granted access" (`oauthVerification`). Non-sensitive scopes alone don't require it.
- **Before verification:** users outside your domain, Gmail accounts included, see the **unverified app** screen. Authorisations are capped at **100 users** while an app is in testing or unverified. The cap is removed only after verification (`oauthVerificationExempt`).
- **Brand verification:**
  - a homepage on a domain you verified in Google Search Console;
  - the privacy-policy link on that homepage, the same as on the consent screen;
  - current project contacts (`oauthVerificationRequirements`).
- **Sensitive or restricted scopes:** a demonstration video and a justification for each scope. Restricted scopes also need an **annual security assessment** by a Google-approved assessor. The assessment details and the restricted-scope list are linked from that page and were not checked here.
- **Submitting** (`gasClientVerification`):
  - verify domain ownership;
  - copy the scopes from the Apps Script Overview;
  - fill in the consent screen: name, logo (1 MB or less, JPEG, PNG or BMP), support email, authorised domains, homepage and privacy-policy URLs;
  - then **Submit for verification**.
- **Timing:** "Most verification requests receive a response within 24 to 72 hours."

## 5. Updating a published add-on

- Deploy → **Manage deployments** → select the active deployment → **Edit** → **New version** → Deploy (`addOnUpdate`).
- **Never "New deployment"**: it creates a new deployment ID that the Marketplace doesn't know.
- Users don't reinstall.
- **New scopes:** add them to the manifest, the Marketplace SDK and the consent screen, and request OAuth verification again. Until then users see "This app isn't verified". Users must also authorise the new scopes.
- Unverified: whether a code-only update to a public add-on triggers another listing review.

## 6. Checklist

- [ ] Private or public decided and written down (it can't change).
- [ ] Standard Cloud project, not shared with another published app; script switched to it, then re-authorised and tested.
- [ ] Consent screen: same name as the listing; for a public listing, the user type is not Internal and the status is not Testing.
- [ ] Scopes identical in `appsscript.json`, the consent screen and the Marketplace SDK; the narrowest that work.
- [ ] Deployment ID of a versioned deployment in App Configuration.
- [ ] Listing assets ready: icons, banner, screenshots, working terms, privacy and support links; a test account if needed.
- [ ] Public with sensitive or restricted scopes: domain verified, brand verified, video and justifications ready, security assessment planned for restricted scopes.
- [ ] Release process: new versions on the same deployment; any scope change means a verification request.

## Sources

[How to publish](https://developers.google.com/workspace/marketplace/how-to-publish) · [Marketplace SDK configuration](https://developers.google.com/workspace/marketplace/enable-configure-sdk) · [Store listing](https://developers.google.com/workspace/marketplace/create-listing) · [App review](https://developers.google.com/workspace/marketplace/about-app-review) · [Publish an add-on](https://developers.google.com/workspace/add-ons/how-tos/publish-add-on-overview) · [Update a published add-on](https://developers.google.com/workspace/add-ons/how-tos/update-published-add-on) · [Apps Script: OAuth client verification](https://developers.google.com/apps-script/guides/client-verification) · [Apps Script: Google Cloud projects](https://developers.google.com/apps-script/guides/cloud-platform-projects) · [OAuth app verification](https://support.google.com/cloud/answer/13463073) · [When verification is not needed](https://support.google.com/cloud/answer/13464323) · [Verification requirements](https://support.google.com/cloud/answer/13464321)
