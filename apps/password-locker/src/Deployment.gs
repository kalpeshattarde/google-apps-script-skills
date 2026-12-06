/**
 * Password Locker
 * Deployment.gs — per-deployment settings that are not company branding.
 *
 * Leave these blank in the source. tools/deploy.mjs writes a filled-in copy into the build it pushes for
 * one deployment target (deployments/<target>.json), so the source stays the same for every company.
 *
 *  SPREADSHEET_ID  The database spreadsheet of a STANDALONE script. Setup then also adds the
 *                  "🔒 Password Locker" menu to that spreadsheet with an installable open trigger.
 *                  Blank = a script bound to its spreadsheet (Extensions → Apps Script) uses that one.
 */

var PASSLOCKER_DEPLOYMENT = {
  SPREADSHEET_ID: ''
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PASSLOCKER_DEPLOYMENT;
}
