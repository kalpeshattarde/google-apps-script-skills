# 17 · Search and lookup interfaces (autocomplete)

**Problem.** Finding a customer by partial name, email or phone across thousands of rows, with suggestions as you type — without flooding the server or showing stale results.

**Recommended solution.** An accessible combobox that waits 200 ms after typing, asks `records.list` for 6 matches, ignores out-of-order responses, and supports arrow keys/Enter/Escape.

**Prerequisites.** Recipe 02 (schema with `searchable` fields). UiKit.

## Client (complete component)

```html
<div class="combo" style="position:relative">
  <label class="label" for="cust">Customer</label>
  <input class="input" id="cust" role="combobox" aria-expanded="false" aria-controls="cust-list" aria-autocomplete="list" autocomplete="off">
  <div class="menu" id="cust-list" role="listbox" hidden style="left:0;right:0;top:100%"></div>
</div>
<script>
(function () {
  const input = document.getElementById('cust'), list = document.getElementById('cust-list');
  let seq = 0, active = -1, items = [];
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const choose = c => { input.value = c.name; input.dataset.id = c.id; close(); input.dispatchEvent(new CustomEvent('picked', { detail: c })); };
  const search = UI.debounce(async () => {
    const term = input.value.trim();
    if (term.length < 2) return close();
    const my = ++seq;
    try {
      const res = await gasRun('records.list', { table: 'Customers', query: { search: term, pageSize: 6 } });
      if (my !== seq) return;                                   // stale
      items = res.rows; active = -1;
      UI.mount(list, items.length ? items.map((c, i) => UI.h('button', { type: 'button', role: 'option', id: 'cust-' + i,
        on: { mousedown: e => { e.preventDefault(); choose(c); } } }, c.name, UI.h('small', { class: 'muted', style: { marginLeft: 'auto' } }, c.email || ''))) : UI.h('div', { class: 'muted small', style: { padding: '8px' } }, 'No matches'));
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    } catch (err) { close(); }
  }, 200);
  input.addEventListener('input', () => { delete input.dataset.id; search(); });
  input.addEventListener('keydown', e => {
    const opts = Array.from(list.querySelectorAll('[role=option]'));
    if (e.key === 'ArrowDown' && opts.length) { e.preventDefault(); active = (active + 1) % opts.length; }
    else if (e.key === 'ArrowUp' && opts.length) { e.preventDefault(); active = (active - 1 + opts.length) % opts.length; }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(items[active]); return; }
    else if (e.key === 'Escape') return close(); else return;
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', active >= 0 ? 'cust-' + active : '');
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
})();
</script>
```

## Server
Nothing new: `Db.query` searches `schema.searchable` fields case-insensitively, after access rules (customers only see their own rows).

## Variants
- Small fixed lists (cities, plans): load once and filter client-side (see multi-step-form mockup).
- Exact lookups in very wide sheets: `sheet.createTextFinder(term).matchEntireCell(true).findNext()`.

## Example
Typing "san" → one call after 200 ms → `[{ name: 'Sana Chopra', email: 'sana.chopra@example.com' }, …]`.

## Test
Mockup `mockups/tables/advanced-search-filter.html` (keyboard: ↓ ↑ Enter Esc). Screen reader: options are announced via `aria-activedescendant`.

## Common failures
- No debounce → one execution per keystroke.
- No `seq` guard → older results overwrite newer ones.
- Rendering suggestions with `innerHTML` → XSS from customer names.

Docs: [ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) · [Range.createTextFinder](https://developers.google.com/apps-script/reference/spreadsheet/range)
