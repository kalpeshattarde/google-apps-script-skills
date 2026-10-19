# 20 · Testing Apps Script code (unit, UI, and in-Google checks)

**Problem.** Apps Script code is usually tested by clicking Run and hoping. Bugs in locks, retries and validation only show up in production.

**Recommended solution.** Three layers:
1. **Unit tests in Node** against in-memory fakes of the Google services (fast, offline) — this kit's `tests/lib/gas-mocks.mjs` + `load-gs.mjs`.
2. **Browser tests** of HTML pages with headless Chrome/Edge (`tests/lib/cdp.mjs`): JS errors, overflow, keyboard paths, theme.
3. **Smoke tests inside Apps Script** for what fakes cannot prove (real quotas, permissions, Drive/Docs/Calendar behaviour).

**Prerequisites.** Node 22+ (uses `node:test`, `vm`, global `WebSocket`). Chrome or Edge for browser tests.

## Unit test example (`tests/my-feature.test.mjs`)

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

test('overdue job marks only past-due rows', () => {
  const { run, state } = loadGs([...BACKEND_FILES, 'src/Overdue.gs']);   // your files after the kit
  run('setupDatabase()');
  run(`Db.createMany('Payments', [
    { customerName: 'A', amount: 10, dueDate: '2020-01-01' },
    { customerName: 'B', amount: 10, dueDate: '2099-01-01' }])`);
  assert.equal(run('markOverdueJob_()'), 1);
  assert.equal(state.spreadsheet.getSheetByName('Payments').toObjects()[0].status, 'Overdue');
});
```
Run: `node --test "tests/*.test.mjs"`.

The loader evaluates every `.gs` file as a classic script in one shared V8 context — the same global-scope model Apps Script uses — so it also catches **load-order bugs** (e.g. `class X extends Y` or `const A = B.c` at top level referencing another file). Test with shuffled file order like `tests/backend.test.mjs` does.

What the fakes model (and what they don't): ranges, formulas from `=` strings, apostrophe text, re-entrant `tryLock`, cache limits, `everyMinutes` allowed values, triggers list, a scripted `UrlFetchApp`, mail quota, a calendar, Drive folders. They do **not** model real latency, quotas over time, permissions/consent, or HTML Service sandbox quirks.

## Browser tests
`node --test tests/browser.test.mjs` loads every mockup and the catalog browser, collects console errors/exceptions, checks horizontal overflow at 1366 px and 390 px, exercises search/filters/theme and copy buttons. Screenshot any page: `node tools/screenshot.mjs mockups/tables/crud-data-table.html out.png 390 844 dark`.

## Smoke tests in Apps Script (run from the editor)

```javascript
function smokeTest() {
  const results = [];
  const check = (name, fn) => { try { fn(); results.push('PASS ' + name); } catch (e) { results.push('FAIL ' + name + ': ' + e.message); } };
  check('spreadsheet reachable', () => getSpreadsheet_());
  check('schemas match sheets', () => Object.keys(SCHEMAS).forEach(t => Db.table_(t)));
  check('secrets present', () => ['WABA_TOKEN', 'WABA_PHONE_ID'].forEach(getSecret_));
  check('email quota', () => { if (MailApp.getRemainingDailyQuota() < 10) throw new Error('low'); });
  check('triggers installed', () => { const h = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction()); ['runJobs', 'processInbox'].forEach(n => { if (h.indexOf(n) < 0) throw new Error(n + ' missing'); }); });
  console.log(results.join('\n'));
  return results;
}
```

## Manual checklist before release
- [ ] Every route returns `{ ok }` envelopes; failure handler shows a message.
- [ ] Keyboard-only walkthrough of the main flow; focus visible; Escape closes dialogs.
- [ ] 390 px width: no horizontal scroll.
- [ ] Deployed a **new version**; `/exec` (not `/dev`) tested with a non-editor account.
- [ ] Quotas reviewed for expected volume.

Docs: [V8 runtime (global scope, file order)](https://developers.google.com/apps-script/guides/v8-runtime) · [Executions/logging](https://developers.google.com/apps-script/guides/logging)
