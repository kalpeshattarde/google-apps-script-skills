# Putting every app on Gumroad: the upload plan

**For:** the AKcelerateHQ owner. **Written:** 2026-11-19. **Goes with:** [GUMROAD_PLAN.md](GUMROAD_PLAN.md) (what to sell and why). **Status:** Phase A done for Wave 1 on 2026-11-19: five unpublished drafts on Gumroad (US$29, short names). Nothing is on sale.

## In one minute

- **The store:** `akceleratehq.gumroad.com`, prices in US dollars, **0 products** (read through the Gumroad connector on 2026-11-19, without changing anything).
- **Recommended way:** Claude creates and fills each product **from here, with the Gumroad connector**, as an unpublished draft, after you confirm its name and price. You do the few things the connector cannot do (store settings, about 30 minutes once; two files per product, or a public link for them). Claude in Chrome is the fallback for those settings pages. It is not connected in this VS Code session.
- **One source for every field:** an upload pack per product (`node tools/gumroad-pack.mjs`), built from the listing that was checked against the app's code. It also says what is still missing.
- **Nothing goes on sale** until that app passed the 5-minute check on a real copy, has its Business Edition copy link, and you say "publish `<app>`".

## 1. The two ways, side by side

| | Gumroad connector, from here (recommended) | Claude in Chrome, in the product editor |
|---|---|---|
| Draft product: name, price, description | yes (`create_draft_product`) | yes, by typing into the editor |
| URL, category, tags, summary, detail rows, receipt message and button | yes (`update_product`) | yes |
| Cover image or video | from a public `https` link, or a YouTube link (`add_cover`) | needs your PC's file picker: you drag the file in |
| Setup guide PDF | from a public `https` link, up to 250 MB (`add_file`) | same: you drag it in |
| "Make your copy" button with the Business Edition link | yes (`add_content_link`) | yes |
| Bundles, launch discount code, a membership (All-Access) | yes (`create_bundle`, `create_discount_code`, membership drafts) | yes |
| Publish | yes, only after your "publish `<app>`" (`publish_product`) | yes, same rule |
| Store settings: payout, tax, profile, refund policy, licence keys, thumbnail, checkout options | **no** | yes |
| Checks itself | reads each product back (`get_product`) and compares it with the pack | screenshots; slower, easier to miss a field |
| Speed for 30 products | minutes each, repeatable | much slower; one tab, one field at a time |

So: **the connector for the products, you (or Claude in Chrome) for the settings pages.**

## 2. What only you can do (once, in Gumroad's settings)

1. **Payout:** your bank or PayPal, as Gumroad offers for India.
2. **Tax:** the tax details Gumroad asks a seller outside the US for. Ask your CA how the payouts are treated for GST and income tax (GUMROAD_PLAN.md §6).
3. **Profile:** name, short bio, logo, the support e-mail buyers see.
4. **Refund policy:** the plan's wording is "14 days, if the app does not work for your business after setup" (GUMROAD_PLAN.md §4). Set it where Gumroad keeps it.
5. **Licence keys:** off for now (turning them on needs one more Google permission in every app: GUMROAD_PLAN.md §5).
6. **Regional prices:** if Gumroad's checkout settings offer lower prices by country (for buyers in India), decide whether to use them. Each product has one currency; the plan's ₹1,999 idea cannot be a second price on the same product.

## 3. Your decisions before the first draft

**Decided by the owner on 2026-11-19:** US$29 now, raised to $49 after the first sales and reviews; short names ("<App> for Google Sheets"), the trade's problem in the summary under the buy button (each listing's **Summary:** line).

1. **Prices.** The packs use the plan's idea, US$29 (launch). Either list at $29 now and raise to $49 later (`update_product`), or list at $49 with a launch code (`create_discount_code`). Recommended: $29 now, raise after the first sales and reviews; it is the simplest to explain.
2. **Names.** The listings' names are long ("AKcelerateHQ Rental Property & Tenant Lease Manager for Google Sheets: rent, deposits and lease renewals in one place"). The store grid may cut them. Option: shorten to "<App> for Google Sheets" and keep the trade's problem in the first line of the description.
3. **Terms** the buyer reads in the copy and guide: `deployment/templates/catalog.json` → `edition` (licence, support, updates).
4. **Gmail buyers.** On a free Gmail copy the app is for the owner alone; staff need Google Workspace (every listing says so). Fine for all five, or say "needs Google Workspace for a team" in the title of some?

## 4. Order of work

**Phase A: drafts (no real-copy check needed; nothing on sale).** After your go on the names and prices of Wave 1, Claude does this for each of the five, one at a time:
1. `list_products`: is it there already? Never a second product for the same app.
2. `create_draft_product` with the pack's name, price and description.
3. `update_product` with the URL (`/l/<app-id>`), category, tags, summary, detail rows, receipt message and button.
4. `get_product`: read back, compare with the pack.
5. `products.json` status `gumroad draft`.

**Phase B: per app, after its real-copy check (GUMROAD_PLAN.md §3).** You say "promote `<app>` to verified". Then, on the PC that holds the template registry:
1. Claude records the check in `products.json` and runs `publish-template.mjs push <id> --edition` and `share <id> --edition`.
2. `add_content_link` with the label "Make your copy (Business Edition)" and the link from `links --edition`. The link goes straight from that command into Gumroad, never into a file, a commit, a message or a post.
3. Files: the setup guide PDF (`tools/build-setup-guides.mjs`) and the cover (the tour thumbnail, 1280×720), see §5.
4. The tour: upload the 16:9 tour to YouTube (unlisted is fine); Claude adds its link as the first cover.

**Phase C: publish.** You open the draft on Gumroad, read it as a buyer would, and say "publish `<app>`". Claude runs `publish_product`, reads it back, and sets the status to `listed`.

**Phase D: when a bundle's apps are all listed.** `create_bundle` at the plan's price (US$79 to 99); a launch code if you want one; All-Access (a membership) and the done-for-you setup service once Wave 1 sells (GUMROAD_PLAN.md §2).

**Waves 2 and 3.** Per app: Claude drafts the listing (each line checked against the app's code), builds its setup guide and pack, then the same phases. One app at a time.

## 5. How the files get to Gumroad

The connector takes a file only from a public `https` link. The setup guide and the cover hold nothing private (the guide has no copy link), so any of these works:

| Way | Effort | Note |
|---|---|---|
| **You drag them into the product editor** | 2 files a product, about 2 minutes | Recommended for Wave 1: nothing to host. |
| Put them on your static site or GitHub Pages (for example `/gumroad/<app-id>/`) | once per release | Then Claude adds them by link. Good for 30 products. |
| A Google Drive link, shared for a minute, then unshared | fiddly | Drive's file links are not always direct downloads. |

Where exported bundles live locally when generated externally: `../AKcelerateHQ-Template-Apps/Gumroad/<app-id>/` (guide, pack, paste sheet) and `../AKcelerateHQ-Content/07 Product Tours/<NN App>/` (optional external product media, excluded from this open-source repo).

## 6. Rules for any session that touches Gumroad

- The Gumroad connector belongs to a Claude account, not to this folder: on 2026-11-20 the account used on this PC had none (and no browser tool), the other account had it. A session without it prepares the listings, guides and packs and stops; the uploads run from a session that has it ([agents/gumroad-uploader.md](../agents/gumroad-uploader.md)).
- Read first (`get_account`, `list_products`); match by name and URL before creating anything.
- Create only drafts, with names and prices you confirmed in that session. Publish only after "publish `<app>`" for that app.
- The Business Edition link never passes through a file. No Gumroad product IDs, links, licence keys or buyer data in this repository: `npm run validate` refuses product links, keys and Google IDs under `deployment/gumroad/`.
- After every change, read the product back and compare it with the pack.
- One product at a time. Record the status in `products.json` and the table in [CONTINUATION.md](../CONTINUATION.md).

## 7. If you use Claude in Chrome instead

Run it where it is connected (the Claude desktop app, or Chrome with the Claude extension, signed in to Gumroad). Give it the product's `PASTE-SHEET.md` and this prompt:

```text
Open gumroad.com, Products, New product (or the existing draft named in the sheet). Fill every field from the
attached PASTE-SHEET.md exactly as written: name, price, description, URL, category, tags, summary, the detail rows,
the receipt message and button. Do not upload files (I will drag them in) and do not add the copy-link button
(I give it to you separately). Stop before Publish and show me the product page preview.
```

It is also the way to do §2's settings pages for you. It can take longer than the connector and needs a screenshot check after each page.

## 8. Commands

```bash
node tools/gumroad-pack.mjs --check                 # readiness of every product with a listing (writes nothing)
node tools/gumroad-pack.mjs [<app-id>]              # write gumroad-pack.json + PASTE-SHEET.md (outside the repo)
node tools/build-setup-guides.mjs [<app-id>]        # the one-page setup guide PDF
node deployment/scripts/publish-template.mjs plan <app-id> --edition   # can its Business Edition be made yet?
```

Wave 1 on 2026-11-19: five drafts on Gumroad (`/l/order-manager`, `/l/enquiry-quote-tracker`, `/l/clinic-patient-manager`, `/l/tenant-lease-manager`, `/l/invoice-manager`), unpublished, US$29, every field read back equal to its pack (Gumroad lowercases tags). Not added yet: covers, setup guides, the tour, the copy-link button (Phase B, after each real-copy check). Clinic: have its privacy line confirmed before it is published (patient records are health data; its listing note).
