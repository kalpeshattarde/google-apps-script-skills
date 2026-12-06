/**
 * Images.gs — pictures for the app's pages: upload a photo, get a link to show it.
 * Page: mockups/forms/image-library.html (production page PageImages.html).
 * Recipe 36, skill gas-image-urls.
 *
 * Routes:
 *   images.upload  { name, mimeType, base64, alt?, width?, height?, share? } (editor) → picture
 *   images.list    { search? } (viewer) → newest first, at most 200
 *   images.get     { id } (viewer) → { id, mimeType, alt, dataUri } — shows a private picture
 *   images.update  { id, alt?, share? } (editor) → picture; share true/false turns the public link on/off
 *   images.delete  { id } (admin) → { id } — trashes the Drive file (only inside the images folder)
 * Every picture the client gets: { id, name, alt, mimeType, bytes, width, height, shared, src, ref, createdAt }.
 *   ref  'app-image:<id>' — works inside this app: UI.image('app-image:<id>') asks images.get for it.
 *   src  the public link when shared, else ''.
 *
 * Where pictures live: one Drive folder, private by default. Apps Script cannot serve image
 * bytes from a web app (ContentService.MimeType has CSV, ICAL, JAVASCRIPT, JSON, TEXT and VCARD
 * only), so a private picture reaches the page as a data: URI from images.get, and only for a
 * signed-in person whose role may read the Images table.
 * share: true sets "anyone with the link can view" (File.setSharing with DriveApp.Access.ANYONE_WITH_LINK,
 * Permission.VIEW) and src = https://drive.google.com/thumbnail?id=<file id>&sz=w1600. That URL form is a
 * community pattern, not documented by Google (unverified: check it on your account, recipe 35); the
 * documented Drive API thumbnailLink lasts only hours. Anyone who gets a shared picture's link can see it.
 * Workspace admins can disable link sharing: setSharing then throws and the route answers CONFIG.
 * Turning sharing off sets Access.PRIVATE and reads getSharingAccess() back to confirm (unverified
 * that this removes every link; Permission.NONE is documented only with Access.ANYONE).
 *
 * Limits: PNG, JPEG, WebP or GIF, checked by magic bytes; SVG refused (it can carry script).
 * At most IMAGES.MAX_BYTES per picture: UI.prepareImage resizes photos in the browser first,
 * because google.script.run's payload limit is not documented. images.get serves at most
 * IMAGES.MAX_GET_BYTES. Drive calls are made outside the database lock (kit rule).
 *
 * Script Properties: IMAGES_FOLDER_ID (required) — a Drive folder the account the app runs as can write.
 * Needs: core backend; SCHEMAS Images (Schemas.gs). Scope: https://www.googleapis.com/auth/drive.
 */
const IMAGES = {
  MAX_BYTES: 2 * 1024 * 1024,
  MAX_GET_BYTES: 2 * 1024 * 1024,
  THUMB_WIDTH: 1600,
  REF: 'app-image:',
  TYPES: {
    'image/png': [0x89, 0x50, 0x4e, 0x47],
    'image/jpeg': [0xff, 0xd8, 0xff],
    'image/gif': [0x47, 0x49, 0x46, 0x38],   // "GIF8"
    'image/webp': [0x52, 0x49, 0x46, 0x46]   // "RIFF"; "WEBP" follows at byte 8 (checked below)
  }
};

const ImagesModule = {
  name: 'images',
  tables: ['Images'], // must exist in SCHEMAS (Schemas.gs)

  routes: {
    'images.upload': { role: 'editor', handler: (p, ctx) => ImagesModule.upload_(p, ctx) },
    'images.list': { role: 'viewer', handler: (p, ctx) => ImagesModule.list_(p, ctx) },
    'images.get': { role: 'viewer', handler: (p, ctx) => ImagesModule.get_(p, ctx) },
    'images.update': { role: 'editor', handler: (p, ctx) => ImagesModule.update_(p, ctx) },
    'images.delete': { role: 'admin', handler: (p, ctx) => ImagesModule.remove_(p, ctx) }
  },

  upload_: function (p, ctx) {
    p = p || {};
    const mimeType = String(p.mimeType || '');
    const magic = Object.prototype.hasOwnProperty.call(IMAGES.TYPES, mimeType) ? IMAGES.TYPES[mimeType] : null;
    if (!magic) throw new AppError('VALIDATION', 'Use a PNG, JPEG, WebP or GIF picture.', { file: 'Use a PNG, JPEG, WebP or GIF picture.' });
    if (typeof p.base64 !== 'string' || !p.base64 || p.base64.length > Math.ceil(IMAGES.MAX_BYTES * 4 / 3) + 8) {
      throw new AppError('VALIDATION', 'The picture must be ' + Math.round(IMAGES.MAX_BYTES / 1048576) + ' MB or smaller.', { file: 'Too large.' });
    }
    let bytes;
    try { bytes = Utilities.base64Decode(p.base64); } catch (e) { throw new AppError('VALIDATION', 'The picture data is not valid base64.'); }
    if (bytes.length > IMAGES.MAX_BYTES) throw new AppError('VALIDATION', 'The picture must be ' + Math.round(IMAGES.MAX_BYTES / 1048576) + ' MB or smaller.', { file: 'Too large.' });
    const head = bytes.slice(0, 12).map(b => b & 0xff);
    const webpOk = mimeType !== 'image/webp' || (head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50); // "WEBP"
    if (!magic.every((v, i) => head[i] === v) || !webpOk) throw new AppError('VALIDATION', 'The file is not the picture type it claims to be.', { file: 'Not a ' + mimeType + ' picture.' });
    const name = this.cleanName_(p.name, mimeType);
    const record = { name: name, alt: String(p.alt || '').trim().slice(0, 250), mimeType: mimeType, bytes: bytes.length };
    ['width', 'height'].forEach(k => { const n = Number(p[k]); if (Number.isInteger(n) && n > 0 && n <= 20000) record[k] = n; }); // display hints from the browser
    Validate.record(SCHEMAS.Images, record, { mode: 'create' }); // fail before touching Drive
    Auth.require(ctx, SCHEMAS.Images.access.write);

    const file = this.folder_().createFile(Utilities.newBlob(bytes, mimeType, name));
    file.setDescription('Picture uploaded to ' + appName_() + (ctx && ctx.email ? ' by ' + ctx.email : ''));
    let row;
    try {
      row = Db.create('Images', record, ctx);
      row = Db.setFields('Images', row.id, { fileId: file.getId(), uploadedBy: (ctx && ctx.email) || '' });
    } catch (err) {
      file.setTrashed(true); // no orphan files in Drive
      throw err;
    }
    const out = this.toClient_(row);
    if (p.share === true) {
      try { return this.setShared_(row.id, true); } catch (err) { out.shareError = err.message; } // uploaded, but stays private
    }
    return out;
  },

  list_: function (p, ctx) {
    const res = Db.query('Images', { search: String((p && p.search) || '').slice(0, 100), sort: { field: 'createdAt', dir: 'desc' }, pageSize: 200 }, ctx);
    return { rows: res.rows.map(r => this.toClient_(r)), total: res.total };
  },

  get_: function (p, ctx) {
    const visible = Db.get('Images', String((p && p.id) || ''), ctx); // role and row rules
    const raw = visible && !visible.archivedAt ? this.raw_(visible.id) : null;
    if (!raw) throw new AppError('NOT_FOUND', 'Picture not found.');
    let blob;
    try { blob = DriveApp.getFileById(String(raw.fileId)).getBlob(); } catch (e) { throw new AppError('NOT_FOUND', 'The picture\'s file is no longer in Drive.'); }
    const bytes = blob.getBytes();
    if (bytes.length > IMAGES.MAX_GET_BYTES) throw new AppError('VALIDATION', 'This picture is too large to show here.');
    // The type comes from the checked upload (SCHEMAS enum), never from Drive or the client.
    return { id: raw.id, mimeType: raw.mimeType, alt: raw.alt || '', dataUri: 'data:' + raw.mimeType + ';base64,' + Utilities.base64Encode(bytes) };
  },

  update_: function (p, ctx) {
    p = p || {};
    const id = String(p.id || '');
    if (!Db.get('Images', id, ctx)) throw new AppError('NOT_FOUND', 'Picture not found.');
    Auth.require(ctx, SCHEMAS.Images.access.write);
    let row = null;
    if (p.alt !== undefined) row = Db.update('Images', id, { alt: String(p.alt || '').trim().slice(0, 250) }, ctx);
    if (p.share === true || p.share === false) return this.setShared_(id, p.share);
    return this.toClient_(row || Db.get('Images', id, ctx));
  },

  remove_: function (p, ctx) {
    const id = String((p && p.id) || '');
    const raw = this.raw_(id);
    if (!raw || raw.archivedAt) throw new AppError('NOT_FOUND', 'Picture not found.');
    Db.remove('Images', id, ctx); // role check, soft delete (archivedAt)
    try {
      const file = DriveApp.getFileById(String(raw.fileId));
      if (this.inFolder_(file)) file.setTrashed(true); // only the app's own folder
    } catch (e) { /* already gone from Drive: the row is archived either way */ }
    return { id: id };
  },

  /** Turns the public link on or off. Drive calls happen outside the lock; the row is written after. */
  setShared_: function (id, on) {
    const raw = this.raw_(id);
    if (!raw || raw.archivedAt) throw new AppError('NOT_FOUND', 'Picture not found.');
    let file;
    try { file = DriveApp.getFileById(String(raw.fileId)); } catch (e) { throw new AppError('NOT_FOUND', 'The picture\'s file is no longer in Drive.'); }
    if (!this.inFolder_(file)) throw new AppError('FORBIDDEN', 'That file is not in the images folder.');
    try {
      if (on) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      else file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW);
    } catch (e) {
      throw new AppError('CONFIG', on ? 'Google Drive refused link sharing (your Workspace admin may have turned it off). The picture stays private and still shows inside the app.' : 'Google Drive refused to change the sharing: ' + e.message);
    }
    if (!on && String(file.getSharingAccess()) !== String(DriveApp.Access.PRIVATE)) throw new AppError('CONFIG', 'Drive still shares this picture. Check its sharing in Google Drive.');
    const src = on ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.getId()) + '&sz=w' + IMAGES.THUMB_WIDTH : '';
    return this.toClient_(Db.setFields('Images', id, { shared: on, src: src }));
  },

  toClient_: function (r) {
    return {
      id: r.id, name: r.name, alt: r.alt || '', mimeType: r.mimeType, bytes: Number(r.bytes) || 0, width: Number(r.width) || null, height: Number(r.height) || null,
      shared: r.shared === true || r.shared === 'TRUE', src: r.shared === true || r.shared === 'TRUE' ? (r.src || '') : '', ref: IMAGES.REF + r.id, createdAt: r.createdAt || null
    };
  },

  /** The stored row with hidden fields (fileId) — server-side only. */
  raw_: function (id) { return Db.indexBy('Images', 'id')[String(id)] || null; },

  inFolder_: function (file) {
    const folderId = getSecret_('IMAGES_FOLDER_ID');
    const parents = file.getParents();
    while (parents.hasNext()) { if (parents.next().getId() === folderId) return true; }
    return false;
  },

  folder_: function () {
    const id = getSecret_('IMAGES_FOLDER_ID');
    try { return DriveApp.getFolderById(id); } catch (e) { throw new AppError('CONFIG', 'IMAGES_FOLDER_ID does not point to a Drive folder this app can open.'); }
  },

  cleanName_: function (name, mimeType) {
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[mimeType];
    let base = String(name || 'picture').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\.[A-Za-z0-9]{1,5}$/, '').trim().slice(0, 100) || 'picture';
    return base + '.' + ext; // the extension always matches the checked type
  }
};
