/**
 * Company profile & branding: defaults on a fresh install, validation, super-admin-only writes,
 * re-checking of values typed into the sheet by hand, logo upload rules, the JSON printed into the
 * sign-in page, the branded backup email, first-administrator setup, and a guard that the product
 * folder carries no customer-specific names.
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { PW, loadServer, seedCompany, client, TINY_PNG_BASE64, pngOfSize } = require('./lib/fixture');

const Code = loadServer();
const { ok, denied, login, call } = client(Code);

// --- Fresh install ---

test('autoSetup on a fresh install: tables, 8 departments, no demo data in production, no roster', () => {
  const summary = Code.autoSetup();
  assert.strictEqual(summary.status, 'READY');
  assert.strictEqual(summary.departments.seeded, true);
  assert.strictEqual(summary.departments.count, 8);
  assert.strictEqual(summary.demoCredentials.seeded, false);
  assert.strictEqual(summary.firstAdmin.enrolled, false, 'Node has no Session, so the owner email is unknown');
  assert(/not set/.test(summary.organization));
  assert.strictEqual(Database.query('_Users').length, 0, 'No people are seeded');
  assert(Database.SCHEMAS._Assets, 'The logo table exists');
});

test('a fresh install shows neutral defaults until the company profile is filled in', () => {
  const b = SettingsService.getBranding();
  assert.strictEqual(b.appName, 'Password Locker');
  assert.strictEqual(b.organizationName, '');
  assert.strictEqual(b.displayName, 'Password Locker');
  assert.strictEqual(b.monogramText, 'PL');
  assert.strictEqual(b.brandColor, '#0a6fa8');
  assert.strictEqual(b.logo, '');
  assert.strictEqual(b.isConfigured, false);
  assert.strictEqual(Code.pageTitle_(Code.publicBranding_()), 'Password Locker');
});

test('bootstrapOwner enrolls the script owner as the first super admin, only once', () => {
  assert.strictEqual(AuthService.bootstrapOwner('').enrolled, false, 'An unknown owner email enrolls nobody');
  const res = AuthService.bootstrapOwner('Olivia.Owner@Acme.Example');
  assert.strictEqual(res.enrolled, true);
  const owner = Database.getById('_Users', 'userId', res.userId);
  assert.strictEqual(owner.email, 'olivia.owner@acme.example');
  assert.strictEqual(owner.fullName, 'Olivia Owner');
  assert.strictEqual(owner.role, 'SUPER_ADMIN');
  assert.strictEqual(owner.departmentId, 'DEPT-MGMT');
  assert.strictEqual(owner.passwordHash, '', 'No password is created for the owner');
  assert.strictEqual(AuthService.bootstrapOwner('second@acme.example').enrolled, false);
  assert.strictEqual(Database.query('_Users').length, 1);
});

// Test bodies run after this file's top-level code, so seeding happens in a step, in order.
let superToken, deptAdminToken, memberToken, auditorToken;
test('seed a synthetic company roster and sign everyone in', () => {
  seedCompany();
  superToken = login('owner@acme.example');
  deptAdminToken = login('hr.admin@acme.example');
  memberToken = login('member@acme.example');
  auditorToken = login('auditor@acme.example');
});

// --- Saving the company profile ---

test('branding.update saves the company profile and normalises the values', () => {
  const b = ok('branding.update', {
    organizationName: '  Acme Consulting  ',
    legalName: 'Acme Consulting Pvt. Ltd.',
    address: '12 Example Road\r\nPune 411001',
    taxId: '27ABCDE1234F1Z5',
    supportEmail: 'IT@Acme.Example',
    supportPhone: '+91 98765 43210',
    website: 'acme.example',
    emailDomain: '@Acme.Example',
    appName: 'Acme Vault',
    tagline: 'Shared passwords, safely',
    brandColor: '#B91C1C',
    monogram: 'ac'
  }, superToken);
  assert.strictEqual(b.organizationName, 'Acme Consulting');
  assert.strictEqual(b.address, '12 Example Road\nPune 411001');
  assert.strictEqual(b.supportEmail, 'it@acme.example');
  assert.strictEqual(b.website, 'https://acme.example');
  assert.strictEqual(b.emailDomain, 'acme.example');
  assert.strictEqual(b.brandColor, '#b91c1c');
  assert.strictEqual(b.monogram, 'AC');
  assert.strictEqual(b.isConfigured, true);
  assert.strictEqual(b.displayName, 'Acme Consulting');
  assert.strictEqual(Code.pageTitle_(Code.publicBranding_()), 'Acme Vault · Acme Consulting');

  const config = SettingsService.getRawConfig_();
  assert.strictEqual(config.ORGANIZATION_NAME, 'Acme Consulting');
  assert.strictEqual(config.BRAND_COLOR, '#b91c1c');
  const audit = Database.query('_AuditLogs', (r) => r.action === 'BRANDING_UPDATED');
  assert(audit.length >= 1 && audit[audit.length - 1].userEmail === 'owner@acme.example');
});

test('the sign-in page receives only public branding', () => {
  const pub = SettingsService.getPublicBranding();
  assert.deepStrictEqual(Object.keys(pub).sort(), ['appName', 'brandColor', 'displayName', 'emailDomain', 'logo', 'monogramText',
    'organizationName', 'supportEmail', 'supportPhone', 'tagline', 'website']);
  assert.strictEqual(pub.organizationName, 'Acme Consulting');
  assert(!('address' in pub) && !('taxId' in pub) && !('legalName' in pub));
});

test('invalid values are rejected and a failed save changes nothing', () => {
  const bad = [
    [{ brandColor: 'red' }, /Brand colour/],
    [{ brandColor: '#12345' }, /Brand colour/],
    [{ website: 'javascript:alert(1)' }, /Website/],
    [{ website: 'ftp://acme.example' }, /Website/],
    [{ logoUrl: 'http://acme.example/logo.png' }, /Logo URL/],
    [{ logoUrl: 'javascript:alert(1)' }, /Logo URL/],
    [{ supportEmail: 'not-an-email' }, /Support email/],
    [{ supportEmail: 'a<b>"@acme.example' }, /Support email/],
    [{ supportPhone: 'call us maybe' }, /Support phone/],
    [{ emailDomain: 'not a domain' }, /Work email domain/],
    [{ monogram: 'ABCD' }, /Monogram/],
    [{ organizationName: '   ' }, /Company name/],
    [{ appName: '' }, /App name/],
    [{ organizationName: 'x'.repeat(121) }, /Company name/],
    [{}, /Nothing to save/]
  ];
  bad.forEach(([patch, re]) => {
    const res = denied('branding.update', patch, superToken, 'INVALID_INPUT');
    assert(re.test(res.message), JSON.stringify(patch) + ' -> ' + res.message);
  });
  denied('branding.update', { tagline: 'Would be saved', brandColor: 'nope' }, superToken, 'INVALID_INPUT');
  assert.strictEqual(SettingsService.getBranding().tagline, 'Shared passwords, safely', 'Nothing is saved when one field is invalid');
});

test('blank optional fields clear their value', () => {
  ok('branding.update', { taxId: '', monogram: '' }, superToken);
  const b = SettingsService.getBranding();
  assert.strictEqual(b.taxId, '');
  assert.strictEqual(b.monogram, '');
  assert.strictEqual(b.monogramText, 'AC', 'Without a monogram the company initials are used');
  ok('branding.update', { taxId: '27ABCDE1234F1Z5' }, superToken);
});

test('only super admins can change the company profile or logo; everyone signed in can read it', () => {
  [deptAdminToken, memberToken, auditorToken].forEach((token) => {
    denied('branding.update', { organizationName: 'Hijacked' }, token, 'FORBIDDEN');
    denied('branding.uploadLogo', { mimeType: 'image/png', base64: TINY_PNG_BASE64 }, token, 'FORBIDDEN');
    denied('branding.removeLogo', {}, token, 'FORBIDDEN');
  });
  assert.strictEqual(ok('branding.get', {}, memberToken).organizationName, 'Acme Consulting');
  denied('branding.get', {}, undefined, 'UNAUTHENTICATED');
  denied('branding.update', { organizationName: 'Anonymous' }, undefined, 'UNAUTHENTICATED');
  assert.strictEqual(SettingsService.getBranding().organizationName, 'Acme Consulting');
});

test('values typed into the _Config sheet by hand are re-checked when read', () => {
  const original = SettingsService.getRawConfig_();
  SettingsService.setValues_({
    BRAND_COLOR: 'red;}body{display:none',
    LOGO_URL: 'javascript:alert(1)',
    WEBSITE: 'javascript:alert(1)',
    APP_NAME: '',
    SUPPORT_EMAIL: '<script>@x'
  });
  const b = SettingsService.getBranding();
  assert.strictEqual(b.brandColor, '#0a6fa8');
  assert.strictEqual(b.logoUrl, '');
  assert.strictEqual(b.logo, '');
  assert.strictEqual(b.website, '');
  assert.strictEqual(b.appName, 'Password Locker');
  assert.strictEqual(b.supportEmail, '');
  SettingsService.setValues_({
    BRAND_COLOR: original.BRAND_COLOR, LOGO_URL: original.LOGO_URL, WEBSITE: original.WEBSITE,
    APP_NAME: original.APP_NAME, SUPPORT_EMAIL: original.SUPPORT_EMAIL
  });
  assert.strictEqual(SettingsService.getBranding().appName, 'Acme Vault');
});

// --- Logo ---

test('a PNG, JPEG or WebP logo up to 32 KB is stored as a data URI and replaces the previous one', () => {
  let b = ok('branding.uploadLogo', { mimeType: 'image/png', base64: TINY_PNG_BASE64 }, superToken);
  assert.strictEqual(b.logoUploaded, true);
  assert.strictEqual(b.logo, 'data:image/png;base64,' + TINY_PNG_BASE64);
  assert.strictEqual(SettingsService.getPublicBranding().logo, b.logo, 'The sign-in page shows the uploaded logo');

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]).toString('base64');
  b = ok('branding.uploadLogo', { mimeType: 'image/jpeg', base64: jpeg }, superToken);
  assert(b.logo.startsWith('data:image/jpeg;base64,'));

  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x1a, 0, 0, 0]), Buffer.from('WEBPVP8 ')]).toString('base64');
  b = ok('branding.uploadLogo', { mimeType: 'image/webp', base64: webp }, superToken);
  assert(b.logo.startsWith('data:image/webp;base64,'));

  b = ok('branding.uploadLogo', { mimeType: 'image/png', base64: pngOfSize(32 * 1024) }, superToken);
  assert(b.logo.startsWith('data:image/png;base64,'));
  assert.strictEqual(Database.query('_Assets').length, 1, 'One logo row, replaced in place');
  assert(Database.query('_Assets')[0].dataUri.length < 50000, 'Fits in one spreadsheet cell');
});

test('unsafe or oversized logo files are refused', () => {
  const cases = [
    [{ mimeType: 'image/svg+xml', base64: Buffer.from('<svg onload="alert(1)"/>').toString('base64') }, /SVG/],
    [{ mimeType: 'image/gif', base64: TINY_PNG_BASE64 }, /PNG, JPEG or WebP/],
    [{ mimeType: 'image/png', base64: Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64') }, /does not match/],
    [{ mimeType: 'image/webp', base64: Buffer.from('RIFF0000WAVEfmt ').toString('base64') }, /does not match/],
    [{ mimeType: 'image/png', base64: pngOfSize(32 * 1024 + 1) }, /32 KB/],
    [{ mimeType: 'image/png', base64: 'not base64 at all!' }, /could not be read/],
    [{ mimeType: 'image/png', base64: '' }, /Choose an image/]
  ];
  cases.forEach(([payload, re]) => {
    const res = denied('branding.uploadLogo', payload, superToken, 'INVALID_INPUT');
    assert(re.test(res.message), payload.mimeType + ' -> ' + res.message);
  });
  assert(SettingsService.getBranding().logo.startsWith('data:image/png;base64,'), 'A refused upload keeps the current logo');
});

test('the uploaded logo wins over a logo URL; removing it shows the URL again', () => {
  ok('branding.update', { logoUrl: 'https://acme.example/logo.png' }, superToken);
  assert(SettingsService.getBranding().logo.startsWith('data:image/png'));
  const b = ok('branding.removeLogo', {}, superToken);
  assert.strictEqual(b.logoUploaded, false);
  assert.strictEqual(b.logo, 'https://acme.example/logo.png');
  assert.strictEqual(Database.query('_Assets').length, 0);
  ok('branding.update', { logoUrl: '' }, superToken);
  assert.strictEqual(SettingsService.getBranding().logo, '');
});

test('a tampered logo row in the sheet is ignored', () => {
  ok('branding.uploadLogo', { mimeType: 'image/png', base64: TINY_PNG_BASE64 }, superToken);
  Database.update('_Assets', 'key', 'logo', { dataUri: 'javascript:alert(1)' });
  const b = SettingsService.getBranding();
  assert.strictEqual(b.logoUploaded, false);
  assert.strictEqual(b.logo, '');
  ok('branding.removeLogo', {}, superToken);
});

// --- Pages and emails ---

test('the branding JSON printed into the sign-in page cannot break out of its <script>', () => {
  const hostile = '</script><img src=x onerror=alert(1)> /* x */ // y';
  ok('branding.update', { tagline: hostile }, superToken);
  const pub = Code.publicBranding_();
  const json = Code.jsonForScript_(pub);
  ['<', '>', '//', '/*', '*/', '\u2028', '\u2029'].forEach((s) => assert(!json.includes(s), 'contains ' + JSON.stringify(s)));
  assert.deepStrictEqual(JSON.parse(json), pub, 'The JSON still parses to the same object');
  assert.strictEqual(JSON.parse(json).tagline, hostile);
  ok('branding.update', { tagline: 'Shared passwords, safely' }, superToken);
});

test('pages fall back to neutral branding if the database cannot be read', () => {
  const real = SettingsService.getPublicBranding;
  SettingsService.getPublicBranding = () => { throw new Error('Spreadsheet unavailable'); };
  try {
    const b = Code.publicBranding_();
    assert.strictEqual(b.appName, 'Password Locker');
    assert.strictEqual(b.brandColor, '#0a6fa8');
  } finally {
    SettingsService.getPublicBranding = real;
  }
});

test('the backup email carries the company details, escaped', () => {
  const brand = Object.assign({}, SettingsService.getBranding(), {
    organizationName: '<b>Evil & Co</b>', legalName: '', address: 'Line 1\nLine 2 <i>', brandColor: 'red;} body {display:none'
  });
  const html = BackupService.emailHtml_(brand, { tables: { _Users: 3 }, fileUrl: 'https://drive.example/file"x' }, '2026-10-29 02:00', true);
  assert(html.includes('&lt;b&gt;Evil &amp; Co&lt;/b&gt; Acme Vault backup'));
  assert(html.includes('Line 1<br>Line 2 &lt;i&gt;'));
  assert(!html.includes('<b>Evil') && !html.includes('<i>'));
  assert(html.includes('background:#0a6fa8'), 'An invalid colour falls back to the default');
  assert(html.includes('href="https://drive.example/file&quot;x"'));
  assert(html.includes('Tax ID: 27ABCDE1234F1Z5'));
});

test('backups include the company profile and logo tables', () => {
  assert(BackupService.BACKUP_TABLES.includes('_Config'));
  assert(BackupService.BACKUP_TABLES.includes('_Assets'));
  assert(!BackupService.BACKUP_TABLES.includes('_Sessions'));
});

// --- Generic product guard ---

// Code, tests and tools must stay company-neutral: every email address uses a reserved example domain
// (or a UI placeholder), and the source holds no Google file, script or deployment IDs.
test('code, tests and tools use only example email domains and no real Google IDs', () => {
  const root = path.join(__dirname, '..');
  const files = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      files.push(full);
    });
  })(root);
  const inside = (folder) => files.filter((f) => path.relative(root, f).split(path.sep)[0] === folder);
  const allowed = (domain) => /(^|\.)(example(\.(com|org|net))?|test)$/.test(domain) || ['company.com', 'yourcompany.com'].includes(domain);

  const badEmails = [];
  inside('src').concat(inside('tests'), inside('tools')).forEach((f) => {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})/g)) {
      if (!allowed(m[1].toLowerCase())) badEmails.push(path.relative(root, f) + ': ' + m[0]);
    }
  });
  assert.deepStrictEqual(badEmails, []);

  const ids = [];
  inside('src').forEach((f) => {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/\b(1[A-Za-z0-9_-]{32,}|AKfyc[A-Za-z0-9_-]{20,})\b/g)) ids.push(path.relative(root, f) + ': ' + m[0]);
  });
  assert.deepStrictEqual(ids, [], 'Spreadsheet, script and deployment IDs belong in deployments/<target>.json');
});

test('script properties use the product prefix only', () => {
  const src = fs.readdirSync(path.join(__dirname, '..', 'src')).map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n');
  const props = Array.from(src.matchAll(/_PROP\s*=\s*'([^']+)'/g), (m) => m[1]);
  assert(props.length >= 7, 'found ' + props.join(', '));
  props.forEach((p) => assert(p.startsWith('PASSLOCKER_'), 'unexpected property name ' + p));
  assert(props.includes('PASSLOCKER_MASTER_ENCRYPTION_KEY_V1') && props.includes('PASSLOCKER_AUTH_PEPPER_V1'));
});

test('everything still works with the signed-in session after branding changes', () => {
  assert(ok('app.bootstrap', {}, memberToken).branding.organizationName === 'Acme Consulting');
  assert.strictEqual(call('auth.login', { email: 'member@acme.example', password: PW }).success, true);
});
