/**
 * DriveFiles.gs — safe uploads into ONE Drive folder.
 *
 * Script Property: UPLOAD_FOLDER_ID (the folder id from its Drive URL).
 * Scope: https://www.googleapis.com/auth/drive (or drive.file if the app
 *        only touches files it created).
 *
 * The client sends base64 (FileReader.readAsDataURL without the prefix).
 * google.script.run's maximum payload size is not documented: keep uploads
 * small (this kit allows 5 MB) and test your largest real file. For large
 * files use Google Picker's upload view or a resumable Drive API upload.
 *
 * Defenses: type allowlist, extension must match the MIME type, magic-byte
 * sniffing (a renamed .exe is rejected), size limit after decoding, file
 * names stripped of path characters, trash limited to the upload folder.
 */
const DRIVE_UPLOAD = {
  MAX_BYTES: 5 * 1024 * 1024,
  ALLOWED: {
    'application/pdf': { ext: ['pdf'], magic: [[0x25, 0x50, 0x44, 0x46]] },          // %PDF
    'image/png': { ext: ['png'], magic: [[0x89, 0x50, 0x4e, 0x47]] },
    'image/jpeg': { ext: ['jpg', 'jpeg'], magic: [[0xff, 0xd8, 0xff]] }
  }
};

const DriveFiles = {
  upload: function (name, mimeType, base64, ctx) {
    const rule = Object.prototype.hasOwnProperty.call(DRIVE_UPLOAD.ALLOWED, mimeType) ? DRIVE_UPLOAD.ALLOWED[mimeType] : null;
    if (!rule) throw new AppError('VALIDATION', 'File type not allowed.');
    const safeName = String(name || 'upload').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);
    const ext = (safeName.split('.').pop() || '').toLowerCase();
    if (rule.ext.indexOf(ext) === -1) throw new AppError('VALIDATION', 'File extension does not match its type.');
    if (typeof base64 !== 'string' || base64.length > Math.ceil(DRIVE_UPLOAD.MAX_BYTES * 4 / 3) + 8) {
      throw new AppError('VALIDATION', 'File is larger than ' + Math.round(DRIVE_UPLOAD.MAX_BYTES / 1048576) + ' MB.');
    }
    let bytes;
    try { bytes = Utilities.base64Decode(base64); } catch (e) { throw new AppError('VALIDATION', 'File data is not valid base64.'); }
    if (bytes.length > DRIVE_UPLOAD.MAX_BYTES) throw new AppError('VALIDATION', 'File is too large.');
    const head = bytes.slice(0, 8).map(b => b & 0xff);
    const magicOk = rule.magic.some(sig => sig.every((v, i) => head[i] === v));
    if (!magicOk) throw new AppError('VALIDATION', 'File content does not match its type.');

    const file = this.folder_().createFile(Utilities.newBlob(bytes, mimeType, safeName));
    file.setDescription('Uploaded via ' + appName_() + (ctx && ctx.email ? ' by ' + ctx.email : ''));
    return this.toClient_(file);
  },

  list: function (limit) {
    const out = [];
    const it = this.folder_().getFiles();
    const max = Math.min(Number(limit) || 100, 500);
    while (it.hasNext() && out.length < max) {
      const f = it.next();
      if (!f.isTrashed()) out.push(this.toClient_(f));
    }
    return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  /** Trashes a file only if it lives in the upload folder. */
  trash: function (id) {
    const folderId = getSecret_('UPLOAD_FOLDER_ID');
    let file;
    try { file = DriveApp.getFileById(String(id)); } catch (e) { throw new AppError('NOT_FOUND', 'File not found.'); }
    let inFolder = false;
    const parents = file.getParents();
    while (parents.hasNext()) { if (parents.next().getId() === folderId) inFolder = true; }
    if (!inFolder) throw new AppError('FORBIDDEN', 'That file is not in the upload folder.');
    file.setTrashed(true);
    return { id: String(id) };
  },

  folder_: function () {
    // A wrong or unshared id fails inside DriveApp with a message that names no setting; say which one.
    const id = getSecret_('UPLOAD_FOLDER_ID');
    try { return DriveApp.getFolderById(id); } catch (e) { throw new AppError('CONFIG', 'UPLOAD_FOLDER_ID does not point to a Drive folder this app can open.'); }
  },

  toClient_: function (f) {
    return { id: f.getId(), name: f.getName(), mimeType: f.getMimeType(), size: f.getSize(), url: f.getUrl(), createdAt: f.getDateCreated().toISOString() };
  }
};
