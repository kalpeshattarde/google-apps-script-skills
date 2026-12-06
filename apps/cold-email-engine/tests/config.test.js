/**
 * Keeps config/*.json honest (run: npm test). The engine doesn't read these files; they document each environment.
 * So they must not drift from the code: every setting in config/defaults.json mirrors SETTING_DEFAULTS in
 * src/Config.gs, every Script Property name is one the code uses, and DEV/DEMO stay in test mode.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const src = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.gs')).map((f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');

function settingDefaults() {
  const code = fs.readFileSync(path.join(ROOT, 'src', 'Config.gs'), 'utf8');
  const block = code.slice(code.indexOf('const SETTING_DEFAULTS = ['), code.indexOf('];', code.indexOf('const SETTING_DEFAULTS = [')));
  const out = {};
  for (const m of block.matchAll(/^\s*\['([A-Z_]+)',\s*'((?:[^'\\]|\\.)*)'/gm)) out[m[1]] = m[2].replace(/\\(.)/g, '$1');
  return out;
}

test('config/defaults.json settings mirror SETTING_DEFAULTS in src/Config.gs exactly', () => {
  const code = settingDefaults();
  assert.ok(Object.keys(code).length >= 20, 'parsed the defaults from Config.gs');
  assert.deepStrictEqual(read('config/defaults.json').settings, code);
});

test('every Script Property named in config/defaults.json is one the code uses', () => {
  const props = read('config/defaults.json').scriptProperties;
  for (const name of [...props.secrets, ...props.configuration, ...props.managedByTheApp]) {
    assert.ok(src.includes("'" + name + "'"), name + ' is used in src/');
  }
});

test('environment files only override known settings; DEV and DEMO stay in test mode; LIVE overrides nothing', () => {
  const known = Object.keys(read('config/defaults.json').settings);
  for (const env of ['dev', 'demo', 'live']) {
    const c = read('config/' + env + '.json');
    assert.strictEqual(c.environment, env);
    for (const k of Object.keys(c.settings)) assert.ok(known.includes(k), env + ': ' + k + ' is a known setting');
  }
  for (const env of ['dev', 'demo']) {
    const c = read('config/' + env + '.json');
    assert.strictEqual(c.data, 'synthetic');
    assert.strictEqual(c.allowRealSends, false);
    assert.strictEqual(c.settings.TEST_MODE, 'TRUE', env + ' keeps test mode on');
  }
  assert.deepStrictEqual(read('config/live.json').settings, {});
});

test('app.config.json matches the code it describes', () => {
  const app = read('app.config.json');
  const manifest = read('src/appsscript.json');
  assert.strictEqual(app.webApp.executeAs, manifest.webapp.executeAs);
  assert.strictEqual(app.webApp.access, manifest.webapp.access);
  assert.ok(src.includes("const DAILY_SWEEP_HANDLER = '" + app.triggers[1].handler + "'"));
  assert.ok(/function autoSendTick\(/.test(src) && /function onOpen\(/.test(src));
});
