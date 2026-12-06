/**
 * LinkPreviews.gs — smart chips for links to this app's records in Google Docs, Sheets and Slides.
 *
 * Someone pastes a link of the form  <the web app's /exec URL>?page=Customers&id=<record id>
 * into a document; if they may read that record in the app, the link becomes a chip with a card
 * (name, status and the fields in LINK_PREVIEW_PAGES). The manifest part is
 * templates/link-previews/manifest-fragment.json (gas-workspace-addons).
 *
 * Documented (preview-links guide and Google's 3p-resources sample, checked 2026-10-22 —
 * research/sources.md):
 *  - Triggers: addOns.docs / sheets / slides .linkPreviewTriggers [{ runFunction, patterns:
 *    [{ hostPattern, pathPrefix }], labelText, localizedLabelText?, logoUrl? }]; labelText is
 *    required even for Slides, which shows a linked title with a hover card instead of a chip.
 *  - Scope https://www.googleapis.com/auth/workspace.linkpreview; the user authorizes the add-on.
 *  - The run function gets event.docs.matchedUrl.url (event.sheets / event.slides in those apps)
 *    and returns a Card; the card header's title becomes the chip's title. Google's samples return
 *    nothing when they can't preview a link. Cards are cached per user for 5 minutes.
 *  - DecoratedText.setText "supports basic HTML formatting", so values from the sheet are escaped.
 * Conflicting: the CardService LinkPreview reference says to return a LinkPreview object; the guide's
 * sample and the 3p-resources sample return a Card — this file follows the two working samples.
 * Unverified (needs a real add-on deployment): whether an add-on may claim script.google.com links
 * (the manifest patterns use the app's own /exec path), Session.getActiveUser() in this context, and
 * whether query strings take part in pattern matching (the code checks page and id itself).
 *
 * Every lookup goes through api('records.get') as the ACTIVE USER, so roles and row rules are the
 * app's own: no role → a card that says so, no data. Only pages in LINK_PREVIEW_PAGES are previewed.
 * The add-on runs next to the user's own file, so getActiveSpreadsheet() is not the app's data (in
 * Sheets it may be THEIR spreadsheet — unverified): previews need APP.SPREADSHEET_ID or the
 * SPREADSHEET_ID setting and show nothing without it. A bound app pins SPREADSHEET_ID itself
 * (setupDatabase or its first page request — Config.gs); an id a copied project inherited is ignored.
 *
 * Needs: core backend.
 * Script Properties: SPREADSHEET_ID (unless APP.SPREADSHEET_ID is set in Config.gs; pinned automatically
 * in a bound project, set by hand in a standalone one).
 */
const LINK_PREVIEW_PAGES = {
  // ?page=<key> in the link → the table, what to call it, and the fields on the card (in order).
  // Resolved at call time. Hidden fields never reach the card (Db strips them for every caller).
  Customers: { table: 'Customers', label: 'Customer', title: 'name', fields: ['status', 'city', 'plan', 'email'] },
  Payments: { table: 'Payments', label: 'Payment', title: 'invoiceNo', fields: ['status', 'customerName', 'amount', 'dueDate'] }
};

/**
 * The linkPreviewTriggers runFunction (public: the manifest names it).
 * @param {Object} event add-on event with docs|sheets|slides.matchedUrl.url
 * @return {Card|undefined} a preview card, or nothing for links this app doesn't preview
 */
function linkPreviewRecord(event) {
  const link = linkPreviewParse_(linkPreviewUrl_(event));
  if (!link) return undefined;
  if (!appSpreadsheetId_()) { // copy-aware (Config.gs): an id inherited from another project does not count
    Log.warn('linkPreview', 'SPREADSHEET_ID is not set; link previews are off so the add-on never reads the user\'s own file');
    return undefined;
  }
  const res = api('records.get', { table: link.spec.table, id: link.id });
  if (!res.ok) return linkPreviewNotice_(link.spec, res.error);
  return linkPreviewCard_(link.spec, res.data || {});
}

// ------------------------------------------------------------ helpers
function linkPreviewUrl_(event) {
  const e = event || {};
  const host = e.docs || e.sheets || e.slides || {};
  return host.matchedUrl && typeof host.matchedUrl.url === 'string' ? host.matchedUrl.url : '';
}

/** page and id from the query string; null unless page is in LINK_PREVIEW_PAGES and id looks like a record id. */
function linkPreviewParse_(url) {
  const query = String(url || '').split('#')[0].split('?')[1];
  if (!query || url.length > 2000) return null;
  const params = {};
  query.split('&').forEach(function (pair) {
    const i = pair.indexOf('=');
    const key = i < 0 ? pair : pair.slice(0, i);
    if (key !== 'page' && key !== 'id') return;
    try { params[key] = decodeURIComponent((i < 0 ? '' : pair.slice(i + 1)).replace(/\+/g, ' ')); } catch (err) { params[key] = ''; }
  });
  const spec = Object.prototype.hasOwnProperty.call(LINK_PREVIEW_PAGES, params.page) ? LINK_PREVIEW_PAGES[params.page] : null;
  if (!spec || !/^[A-Za-z0-9_-]{1,64}$/.test(params.id || '')) return null;
  return { spec: spec, id: params.id };
}

function linkPreviewCard_(spec, row) {
  const section = CardService.newCardSection();
  spec.fields.forEach(function (f) {
    const value = linkPreviewValue_(row[f]);
    if (value) section.addWidget(CardService.newDecoratedText().setTopLabel(linkPreviewLabel_(f)).setText(escapeHtml_(value)));
  });
  const title = linkPreviewPlain_(row[spec.title]) || spec.label;
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle(title).setSubtitle(spec.label + ' · ' + appName_()))
    .addSection(section)
    .build();
}

/** A card without data: the person learns only that the link is the app's and why they can't see it. */
function linkPreviewNotice_(spec, error) {
  const code = error && error.code;
  const text = code === 'NOT_FOUND' ? 'This record no longer exists, or you can\'t see it.'
    : code === 'FORBIDDEN' || code === 'UNAUTHENTICATED' ? 'You don\'t have access to this in ' + appName_() + '. Ask an admin to add you.'
      : 'The preview isn\'t available right now' + (error && error.requestId ? ' (request ' + error.requestId + ')' : '') + '.';
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle(spec.label + ' in ' + appName_()))
    .addSection(CardService.newCardSection().addWidget(CardService.newDecoratedText().setText(escapeHtml_(text))))
    .build();
}

function linkPreviewValue_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v === true || v === false) return v ? 'Yes' : 'No';
  const s = String(v);
  return (/^\d{4}-\d{2}-\d{2}T/.test(s) ? s.slice(0, 10) : s).slice(0, 200);
}

/** Titles are shown as plain text; keep them short and free of markup characters. */
function linkPreviewPlain_(v) {
  return linkPreviewValue_(v).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);
}

/** customerName → "Customer name". */
function linkPreviewLabel_(field) {
  const words = String(field).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
