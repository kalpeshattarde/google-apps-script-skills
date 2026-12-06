/**
 * upload_sheet.js — Uploads dist/AKcelerateHQ-Outreach-Sheet.xlsx to Google Drive as a native Google Sheet,
 * using the account you logged into with clasp, and prints the new Sheet ID.
 *
 *   npx clasp -u workspace login          # once
 *   node scripts/upload_sheet.js workspace   # → Sheet ID + URL
 *
 * Uses clasp's drive.file permission, which only covers files this tool creates.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { OAuth2Client } = require('google-auth-library');

const user = process.argv[2] || 'default';
const FILE = path.join(__dirname, '..', 'dist', 'AKcelerateHQ-Outreach-Sheet.xlsx');
const TITLE = process.argv[3] || 'AKcelerateHQ Outreach OS — Leads';

async function main() {
  if (!fs.existsSync(FILE)) throw new Error('Run "npm run build:sheet" first.');
  const rc = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.clasprc.json'), 'utf8'));
  const creds = rc.tokens && rc.tokens[user];
  if (!creds) throw new Error('No clasp login named "' + user + '". Run: npx clasp -u ' + user + ' login');

  const client = new OAuth2Client(creds.client_id, creds.client_secret);
  client.setCredentials({ refresh_token: creds.refresh_token });

  const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const bytes = fs.readFileSync(FILE);
  const metadata = { name: TITLE, mimeType: 'application/vnd.google-apps.spreadsheet' };

  // Resumable upload: recommended by Drive for files near/over 5 MB, and retried on transient 5xx errors.
  async function upload() {
    const session = await client.request({
      url: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,owners(emailAddress)',
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': XLSX_TYPE, 'X-Upload-Content-Length': String(bytes.length) },
      body: JSON.stringify(metadata)
    });
    const location = session.headers.location || (session.headers.get && session.headers.get('location'));
    if (!location) throw new Error('Drive did not return an upload session URL.');
    return client.request({ url: location, method: 'PUT', headers: { 'Content-Type': XLSX_TYPE }, body: bytes, timeout: 600000 });
  }

  console.log('Uploading ' + path.basename(FILE) + ' and converting to Google Sheets (this can take a minute)…');
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await upload();
      break;
    } catch (err) {
      const status = err.response && err.response.status;
      if (attempt >= 4 || (status && status < 500)) throw err;
      console.log('Drive returned ' + (status || err.message) + ', retrying (' + attempt + '/3)…');
      await new Promise(r => setTimeout(r, attempt * 5000));
    }
  }
  console.log('Owner: ' + res.data.owners.map(o => o.emailAddress).join(', '));
  console.log('SHEET_ID=' + res.data.id);
  console.log(res.data.webViewLink);
}

main().catch(err => {
  console.error(err.response ? JSON.stringify(err.response.data) : err.message);
  process.exit(1);
});
