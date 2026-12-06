# Agent: listing-writer

**Job:** write an app's Gumroad listing in which **every line is checked against the app's code**, then build its one-page setup guide and its upload pack. Nothing goes to Gumroad here (that is [gumroad-uploader.md](gumroad-uploader.md)).

**Use it when:** an app has had its pass ([app-pass.md](app-pass.md)) and is next in the queue (docs/CONTINUATION.md, "The 30 products for sale").

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md).

## Read first

- [docs/gumroad/GUMROAD_PLAN.md](../gumroad/GUMROAD_PLAN.md) §4 (the listing template) and [docs/gumroad/UPLOAD_PLAN.md](../gumroad/UPLOAD_PLAN.md).
- A finished listing as the model: [deployment/gumroad/listings/membership-manager.md](../../deployment/gumroad/listings/membership-manager.md).
- The app's entry in [deployment/gumroad/products.json](../../deployment/gumroad/products.json) (name, version, automations count).
- The app's code: `APP_AUTOMATIONS` (names, times, which start on or off, which reach customers), `Schemas.gs` (the fields), `AppRoutes.gs` (what it can do), `Index.html` (button and page names as the user sees them), its README (Script Properties the owner sets).

## Steps

1. Copy the model's structure into `deployment/gumroad/listings/<id>.md`:
   - a **draft note for the owner** on top (status, version checked, what is still owed: the real-copy check, the cover, the tour, the Business Edition link; price); it is not part of the listing;
   - `**Name:**` "AKcelerateHQ <App> for Google Sheets"; `**Summary:**` the trade's problem in one line plus what they get;
   - short description (two lines: the trade's pain, then what the app does);
   - **What it does:** 5 to 7 bullets of what the code really does; the last one is the automations ("Works for you every morning"), with each one's time and day as in `APP_AUTOMATIONS`, and that each is switched on or off and timed from ⚡;
   - **What you get, What you need, Setup in 3 steps, Questions, Tags**, as in the model.
2. **Check every line against the code.** A claim you cannot point to in the code comes out. Say in the questions what the app does **not** do (no WhatsApp API: it writes the message, you press send; no online payments unless built; no import unless built).
3. **Platform limits, always:** on a free Gmail copy the app is for the owner alone (staff cannot sign in: docs/SETUP-GUIDE.md step 7); staff need Google Workspace. Google's daily limits: about 90 minutes of automations and 100 e-mails a day on a free account.
4. **Copy rules:** plain words; no en or em dashes (validate refuses them); no "100%", "seamless", "verified", "lifetime", "engineering team"; no invented numbers.
5. `products.json`: status `listing drafted` and `"listing": "deployment/gumroad/listings/<id>.md"`.
6. Build the guide and the pack (written outside the repository, in `../AKcelerateHQ-Template-Apps/Gumroad/<id>/`):
   ```bash
   node tools/build-setup-guides.mjs <id>
   node tools/gumroad-pack.mjs <id>
   node tools/gumroad-pack.mjs --check
   ```
   The guide must be one A4 page; it prints step 3 of the listing after "Your details.", so write step 3 to stand alone. The pack must be within Gumroad's limits (`LIMITS` in `tools/gumroad-pack.mjs`: summary 200 characters with the standard second sentence, so keep the first one under about 85; up to 10 tags of 2 to 20 characters; receipt 500; button 26). These files are written outside the repository: on another PC, rebuild every drafted product's guide and pack (`node tools/build-setup-guides.mjs`, `node tools/gumroad-pack.mjs`, no id) before relying on them.
7. Update the table in docs/CONTINUATION.md ("Gumroad status" column) and run `npm run validate` (check `gumroad`).

## Never

- Copy a claim from the app's name, an old listing, a PRD or marketing pack without finding it in the code (Wave 1's first drafts promised a Shopify import, an IndiaMART pull and a GST split that do not exist).
- Put a Gumroad product ID, copy link, licence key or buyer data anywhere in the repository (validate refuses them; the repository may be public).
- Mark a product `checked` or `listed`: only after the owner's real-copy check (`checked`) and the owner's "publish" (`listed`).

## Done means

- The listing, its owner's note, the guide (1 page) and the pack (within limits); `npm run validate` 0 errors.
- products.json and the CONTINUATION table updated; factory CHANGES; WORKING-NOW.md with the next app in the queue.
