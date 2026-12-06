/**
 * Static check: every server call goes to a function that exists. Catches what the v1.3.0 port
 * shipped with (2026-11-07): AuthService called a sameText_() helper that only existed in other
 * files, and CredentialService called AuthService.hasPermission(), which AuthService never had.
 * Both only fail when that line runs, so ordinary tests can miss them.
 * Run: node --test tests/
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');

/** Code without comments and string contents, so text inside them is not read as calls. */
function code(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''");
}

function undefinedCalls(srcDir) {
  const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.gs'));
  const raw = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(srcDir, f), 'utf8')]));
  const globals = new Set();
  Object.values(raw).forEach((s) => { for (const m of code(s).matchAll(/^function\s+([A-Za-z0-9_$]+)/gm)) globals.add(m[1]); });

  // What each `var XService = (function () { ... return { a: a, ... }; })();` module exports.
  const exportsOf = {};
  Object.values(raw).forEach((s) => {
    const m = /^var\s+([A-Za-z]+)\s*=\s*\(function/m.exec(s);
    if (!m) return;
    const tail = s.slice(s.lastIndexOf('\n  return {'));
    exportsOf[m[1]] = new Set([...tail.matchAll(/^\s+([A-Za-z0-9_$]+)\s*:/gm)].map((x) => x[1]));
  });

  const problems = new Set();
  Object.entries(raw).forEach(([f, s]) => {
    const c = code(s);
    const local = new Set([...c.matchAll(/function\s+([A-Za-z0-9_$]+)\s*\(/g)].map((m) => m[1]));
    for (const v of c.matchAll(/(?:var|let|const)\s+([A-Za-z0-9_$]+)\s*=\s*function/g)) local.add(v[1]);
    for (const m of c.matchAll(/(?<![.\w$])([A-Za-z0-9$]+_)\s*\(/g)) {
      if (!local.has(m[1]) && !globals.has(m[1])) problems.add(`${f}: ${m[1]}() is not defined`);
    }
    for (const m of c.matchAll(/\b([A-Z][A-Za-z]+Service|Database)\.([A-Za-z0-9_$]+)\s*\(/g)) {
      const ex = exportsOf[m[1]];
      if (ex && !ex.has(m[2])) problems.add(`${f}: ${m[1]}.${m[2]}() is not exported by ${m[1]}`);
    }
  });
  return { problems: [...problems], services: Object.keys(exportsOf) };
}

test('every helper and service function the server calls exists', () => {
  const { problems, services } = undefinedCalls(SRC);
  assert(services.length >= 9, 'The check found the service modules (' + services.join(', ') + ')');
  assert.deepStrictEqual(problems, []);
});

test('the check itself catches a missing helper and a missing service export', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pl-calls-'));
  try {
    fs.writeFileSync(path.join(tmp, 'AlphaService.gs'),
      'var AlphaService = (function() {\n  function a() { return missing_(1); }\n  return {\n    a: a\n  };\n})();\n');
    fs.writeFileSync(path.join(tmp, 'BetaService.gs'),
      'var BetaService = (function() {\n  function b() { return AlphaService.nope(); }\n  return {\n    b: b\n  };\n})();\n');
    const { problems } = undefinedCalls(tmp);
    assert.deepStrictEqual(problems.sort(), ['AlphaService.gs: missing_() is not defined', 'BetaService.gs: AlphaService.nope() is not exported by AlphaService']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
