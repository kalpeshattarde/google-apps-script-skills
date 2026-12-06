// Detection rules shared by the secret scan (tools/validate) and the migration import (tools/migration).
// Matches are reported by rule, file and line with a masked preview. A matched value is never printed in full.
import path from 'node:path';
import { lineOf } from './core.mjs';

/** Credentials. Any match is an error: rotate or revoke the credential, then remove it (docs/migration/SECURITY_AUDIT.md). */
export const CREDENTIAL_RULES = [
  { id: 'private-key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?-----/g, what: 'a private key' },
  { id: 'google-service-account', re: /"type"\s*:\s*"service_account"/g, what: 'a Google service-account key file' },
  { id: 'google-api-key', re: /AIza[0-9A-Za-z_-]{35}/g, what: 'a Google API key' },
  { id: 'google-oauth-token', re: /\bya29\.[0-9A-Za-z_-]{20,}/g, what: 'a Google OAuth access token' },
  { id: 'google-refresh-token', re: /\b1\/\/0[0-9A-Za-z_-]{30,}/g, what: 'a Google OAuth refresh token' },
  { id: 'oauth-client-secret', re: /GOCSPX-[0-9A-Za-z_-]{20,}|"client_secret"\s*:\s*"[^"\s]{10,}"/g, what: 'an OAuth client secret' },
  { id: 'oauth-refresh-token-json', re: /"refresh_token"\s*:\s*"[^"\s]{10,}"/g, what: 'an OAuth refresh token (for example from .clasprc.json)' },
  { id: 'anthropic-key', re: /sk-ant-(?:api|admin)\d{2}-[0-9A-Za-z_-]{20,}/g, what: 'an Anthropic API key' },
  { id: 'openai-key', re: /\bsk-(?:proj|svcacct|admin)-[0-9A-Za-z_-]{20,}|\bsk-[A-Za-z0-9]{48}\b/g, what: 'an OpenAI API key' },
  { id: 'openrouter-key', re: /\bsk-or-v1-[0-9a-f]{32,}/g, what: 'an OpenRouter API key' },
  { id: 'github-token', re: /\bgh[pousr]_[0-9A-Za-z]{36,}|\bgithub_pat_[0-9A-Za-z_]{40,}/g, what: 'a GitHub token' },
  { id: 'slack-token', re: /\bxox[abprs]-[0-9A-Za-z-]{10,}/g, what: 'a Slack token' },
  { id: 'aws-access-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, what: 'an AWS access key ID' },
  { id: 'payment-live-key', re: /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}|\brzp_live_[0-9A-Za-z]{10,}/g, what: 'a live payment-provider key' },
];

/** Looks like a literal credential assigned in code. Warning: test fixtures trip it, so review and allowlist those. */
export const SUSPECT_RULES = [
  {
    id: 'hardcoded-credential',
    re: /\b(?:api[_-]?key|secret|token|passw(?:or)?d)["']?\s*[:=]\s*["'][A-Za-z0-9_\-+/=.]{24,}["']/gi,
    what: 'what looks like a hard-coded credential',
  },
];

/**
 * Environment-specific identifiers. A Script ID or Drive file ID is not a credential, but it ties a file to one
 * environment and, on a link-shared file, is enough to open it. They belong in git-ignored deployment targets or
 * GitHub secrets. All-caps placeholders such as PASTE_YOUR_SCRIPT_ID are ignored.
 */
export const ENV_ID_RULES = [
  { id: 'environment-id', re: /\bAKfyc[A-Za-z0-9_-]{30,}/g, what: 'an Apps Script deployment ID' },
  {
    id: 'environment-id',
    re: /(?:scriptId|spreadsheetId|parentId|templateSpreadsheetId|openById\(|\/spreadsheets\/d\/|\/document\/d\/|\/file\/d\/|\/projects\/|\/folders\/)["'\s:=(]*([A-Za-z0-9_-]{30,})/g,
    group: 1,
    what: 'a Google Script or Drive file ID',
  },
];

const looksLikeRealId = (s) => /[a-z]/.test(s) && /[0-9]/.test(s);

/**
 * A bare Script/Drive/deployment ID as a whole value (manifests and config hold names, never IDs).
 * Git SHAs don't count, and neither do lowercase slugs of words joined by single hyphens
 * (e.g. the repository name client-012-coaching-academy-manager): Google IDs are random mixed-case strings.
 */
export const looksLikeGoogleId = (s) =>
  typeof s === 'string' && /^[A-Za-z0-9_-]{30,}$/.test(s) && !/^[0-9a-f]{40}$/.test(s) && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && looksLikeRealId(s);

export const mask = (s) => String(s).slice(0, 6) + '…';

/** Scan text with a rule list. Returns [{ rule, what, line, preview }], at most `cap` per rule. */
export function scanText(text, rules, cap = 5) {
  const findings = [];
  for (const rule of rules) {
    rule.re.lastIndex = 0;
    let m;
    let n = 0;
    while ((m = rule.re.exec(text)) && n < cap) {
      const value = rule.group ? m[rule.group] : m[0];
      if (rule.id === 'environment-id' && !looksLikeRealId(value)) continue;
      findings.push({ rule: rule.id, what: rule.what, line: lineOf(text, m.index), preview: mask(value) });
      n++;
    }
  }
  return findings;
}

/** Files that must never be committed, whatever they contain. */
export const DATA_EXTENSIONS = ['.xlsx', '.xls', '.xlsm', '.ods', '.csv', '.tsv', '.parquet', '.sqlite', '.sqlite3', '.db', '.jsonl'];
const KEY_EXTENSIONS = ['.pem', '.p12', '.pfx', '.key', '.keystore', '.jks'];

export function fileRule(rel) {
  const base = path.posix.basename(rel);
  const ext = path.posix.extname(base).toLowerCase();
  if (base === '.clasprc.json') return { rule: 'clasp-credentials', what: 'clasp login credentials (OAuth refresh token)' };
  if (base === '.clasp.json') return { rule: 'clasp-project-file', what: 'a local clasp project file (Script ID); commit .clasp.json.example instead' };
  if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') return { rule: 'env-file', what: 'an environment file; commit .env.example with placeholders instead' };
  if (KEY_EXTENSIONS.includes(ext)) return { rule: 'key-file', what: 'a key or certificate file' };
  if (/^(credentials|client_secret[^/]*|token|service[-_]?account[^/]*)\.json$/i.test(base)) return { rule: 'credential-file', what: 'a credential file' };
  if (/(^|\/)deployments\/[^/]+\.json$/.test(rel) && base !== 'example.json') return { rule: 'deployment-target', what: 'a deployment target with real IDs (keep it git-ignored)' };
  if (DATA_EXTENSIONS.includes(ext)) return { rule: 'data-file', what: 'a data file (lead/customer exports must not be committed)' };
  if (base === 'SeedData.gs') return { rule: 'generated-seed-data', what: 'seed data generated from a real lead workbook' };
  return null;
}

/** Domains reserved for documentation and tests (RFC 2606 / RFC 6761). */
export function isReservedDomain(domain) {
  const d = domain.toLowerCase();
  return ['example.com', 'example.net', 'example.org', 'localhost'].includes(d) ||
    /\.(example\.com|example\.net|example\.org|example|test|invalid|localhost)$/.test(d);
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;

/** Above this many distinct real-looking addresses, a file is treated as a possible personal-data dataset. */
export const PERSONAL_DATA_THRESHOLD = 25;

/** Distinct e-mail addresses on non-reserved domains (minus extra allowed domains). */
export function realEmailCount(text, allowedDomains = []) {
  const allowed = new Set(allowedDomains.map((d) => d.toLowerCase()));
  const seen = new Set();
  EMAIL_RE.lastIndex = 0;
  let m;
  while ((m = EMAIL_RE.exec(text))) {
    const domain = m[1].toLowerCase();
    if (isReservedDomain(domain) || allowed.has(domain)) continue;
    seen.add(m[0].toLowerCase());
  }
  return seen.size;
}
