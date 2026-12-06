// The secret and ID detection rules are maintained in ONE place: tools/validate/lib/rules.mjs in the master
// repository. A client repository gets a verbatim copy in tooling/lib/vendor/ inside every release package, so it
// scans with exactly the rules of the release it runs. This file picks whichever copy is present.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const vendored = new URL('./vendor/rules.mjs', import.meta.url);
const master = new URL('../../../tools/validate/lib/rules.mjs', import.meta.url);
const rules = await import(fs.existsSync(fileURLToPath(vendored)) ? vendored.href : master.href);

export const { CREDENTIAL_RULES, SUSPECT_RULES, ENV_ID_RULES, fileRule, scanText, looksLikeGoogleId } = rules;

/** Strings anywhere in a JSON value that are credentials or real Google IDs: [{ at, what }]. */
export function findSecretsInJson(value) {
  const found = [];
  (function walk(v, at) {
    if (typeof v === 'string') {
      for (const f of scanText(v, CREDENTIAL_RULES)) found.push({ at, what: f.what });
      for (const f of scanText(v, ENV_ID_RULES)) found.push({ at, what: f.what });
      if (looksLikeGoogleId(v)) found.push({ at, what: 'what looks like a Script/Drive ID' });
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at ? at + '.' + k : k);
  })(value, '');
  return found;
}

/** Master-repository paths of the files a package vendors into tooling/lib/vendor/ (rules.mjs imports core.mjs). */
export const VENDORED_FROM_MASTER = { 'lib/vendor/rules.mjs': 'tools/validate/lib/rules.mjs', 'lib/vendor/core.mjs': 'tools/validate/lib/core.mjs' };
