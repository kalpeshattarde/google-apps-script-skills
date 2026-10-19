# Compatibility: where each kind of UI runs, and which libraries are safe to add

Verified 2026-10-17. Facts are labelled with their source in [sources.md](sources.md). Machine-readable versions: `catalog/components.json` (`contexts` per component) and `catalog/integrations.json` (per library or service).

## 1. The four contexts

| Context | How it opens | Size | Identity | Typical use |
|---|---|---|---|---|
| **Sidebar** | `SpreadsheetApp.getUi().showSidebar(html)` from a menu or button | About 300 px wide, fixed by Google; desktop editors only | The signed-in editor | Tools that act on the current sheet or selected row |
| **Dialog** | `ui.showModalDialog(html.setWidth(w).setHeight(h), title)` or `showModelessDialog` | You choose width and height | The signed-in editor | Bigger forms, previews, confirmations, mini dashboards inside Sheets |
| **Web app** | `doGet(e)` on a deployment URL | Full page | Depends on "Execute as" and "Who has access" | Staff apps, client portals, public forms |
| **External** | A page you host elsewhere calling the web app | Full page, your domain | Whatever you implement (key, token, Google sign-in on your side) | Public websites, apps that need features Apps Script pages lack |

A component's support level in the catalog:

- **yes** — works as designed.
- **limited** — works with a compromise; the component's `limitations` say which (usually width or touch).
- **no** — do not build it there; the catalog suggests the closest supported option.

Across the 88 catalog components: sidebar 35 yes / 36 limited / 17 no; dialog 71 / 8 / 9; web app 75 / 4 / 9; external 81 / 1 / 6.

## 2. Rules that apply inside every HTML Service page

| Rule | Why | Source |
|---|---|---|
| Pages run in the IFRAME sandbox; `setSandboxMode()` no longer changes anything | Only one sandbox mode remains | [Restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| Load external scripts and styles over HTTPS | Mixed content is blocked | [Restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| Links that leave the app need `target="_top"` or `target="_blank"` (or `<base target="_top">`) | The page is inside an iframe | [Restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| Viewport and other allowed meta tags go through `HtmlOutput.addMetaTag` | Meta tags in the file are ignored | [Best practices](https://developers.google.com/apps-script/guides/html/best-practices) |
| `google.script.run` passes only primitives, plain objects/arrays and a single form | Dates, functions and DOM nodes fail | [Communication](https://developers.google.com/apps-script/guides/html/communication) |
| `google.script.url` and `google.script.history` are for web apps | They do nothing useful in sidebars/dialogs | [history](https://developers.google.com/apps-script/guides/html/reference/history) |
| Embedding a web app in another site needs `setXFrameOptionsMode(ALLOWALL)` | Default blocks framing | [Web apps](https://developers.google.com/apps-script/guides/web) |

## 3. Browser features inside HTML Service pages

| Feature | Status | Notes |
|---|---|---|
| Modern JavaScript (ES2015+), `fetch` to other HTTPS APIs, `Promise`, `URLSearchParams` | Works | Client-side code runs in the user's browser, not in Apps Script's V8 |
| `localStorage` / `sessionStorage` | Works, per browser | Origin is a Google sandbox domain; treat as a convenience cache only. The kit wraps it (`UI.storage`) so blocked storage never throws |
| `FileReader`, `<input type="file">` | Works | Used by the upload pattern (base64 to `files.upload`) |
| HTML5 drag and drop | Works with a mouse | No touch support in browsers; add keyboard moves (kit Kanban) or SortableJS for touch |
| Blob downloads (`UI.download`) | Works in the kit's local tests | Sandbox flags are controlled by Google — verify in your deployment |
| Clipboard (`navigator.clipboard`) | Varies | May be blocked by iframe permission policy; keep a select-and-copy fallback |
| Camera, microphone, geolocation | Unverified | Not documented for HTML Service; use `<input type="file" accept="image/*" capture>` as the reliable option |
| Service workers, web push, installable PWA | Not possible | Pages are served from a Google sandbox domain |
| Websockets to your own server | Technically possible from the browser | No Apps Script server side for them; needs an external realtime service |

## 4. Server-side runtime

| Topic | Rule |
|---|---|
| Runtime | V8 only (Rhino stopped after 2026-01-31) |
| Global scope | All `.gs` files share one scope and load in file order — no top-level code that reads another file's constants. The kit's load-order test (`tests/backend.test.mjs`) loads files reversed and shuffled |
| Modules | No `import`/`export`; use globals, object namespaces (`Db`, `Http`) and libraries |
| `class` | Supported, but `class X extends Y` at top level runs at load time — use factories (`httpError_`) when `Y` lives in another file |
| Libraries | Pin a version; library functions are not callable from `google.script.run` directly |

## 5. Vetted client libraries

These are options, not dependencies: the kit itself ships without third-party code (`templates/frontend/UiKit.html`). Licences are noted as "verify at adoption" — check the licence file of the exact version you pin.

| Need | Library | Works in | Licence (verify) | Integration notes |
|---|---|---|---|---|
| More chart types (geo, timeline, gauge) | Google Charts | all contexts | Google terms; must load from Google | Data sent with chart requests may be logged briefly — don't chart secrets |
| Canvas charts | Chart.js | all | MIT | Add a table view; canvas text is not accessible |
| Large/complex charts | Apache ECharts | dialog, web app (sidebar limited) | Apache-2.0 | Heavy bundle |
| Spreadsheet-like grid | Tabulator | dialog, web app | MIT | Remote pagination via your `records.list` route; escape formatter output |
| Enterprise grid | AG Grid Community | dialog, web app | MIT (Enterprise features are commercial) | Usually overkill |
| Touch drag and drop | SortableJS | all | MIT | Call your move route in `onEnd` |
| Full calendar | FullCalendar | dialog, web app | MIT core; premium plugins commercial | Event source → `appointments.range` |
| Date picker | flatpickr | all | MIT | Native `<input type="date">` is often enough |
| Searchable select | Tom Select | all | Apache-2.0 | `load()` → `gasRun('records.list', { search })` |
| CSV parsing in the browser | Papa Parse | all | MIT | Server alternative: `Utilities.parseCsv` |
| Excel files | SheetJS CE | dialog, web app | Apache-2.0 (CE) | Use the vendor's CDN; cap file size |
| Client-side PDFs | jsPDF | dialog, web app | MIT | Official documents: Docs templates (`Reports.gs`) so files land in Drive |
| Small reactive framework | Alpine.js | all | MIT | Use `x-text`, never `x-html` with data |
| Full SPA framework | Vue / React | dialog, web app | MIT | Build locally into one inlined HTML file and push with clasp |
| Utility CSS | Tailwind | all | MIT | Build the CSS locally; the Play CDN is for prototyping |
| Component CSS | Bootstrap | all | MIT | Heavier than a sidebar needs |
| Maps | Leaflet | dialog, web app | BSD-2-Clause | Tile providers have usage policies; geocode server-side within Maps quotas |
| Drive file chooser | Google Picker | dialog (web app limited) | Google API terms | Needs a developer key and OAuth token — keep scopes to `drive.file` |

### Rich text editing (vetted combination)

The catalog's `rich-text-editor` component is not built into the kit because it needs a library. The combination that keeps stored HTML safe:

1. **Quill** (BSD-3-Clause, verify) for editing.
2. **DOMPurify** (Apache-2.0 or MPL-2.0, verify) to sanitize the HTML **before saving** on the client.
3. Sanitize again **before rendering**, and prefer rendering plain text with `textContent` wherever formatting is not essential.
4. Store the HTML in a `text` field with a size cap in `SCHEMAS`; never print it with `<?!= ?>`.

Stored HTML is a stored-XSS risk by nature; if users only need line breaks and links, use a `<textarea>` and render with `textContent` plus a linkify step that builds anchors with `UI.h`.

### Adding any library — checklist

- [ ] HTTPS URL with an exact version (`@1.2.3`), or the minified file pasted into an `.html` partial and included with `include()`.
- [ ] Licence checked for that version; commercial add-ons avoided unless paid for.
- [ ] Every callback that returns HTML escapes data (formatters, tooltips, renderers).
- [ ] Works at 300 px if it will be used in a sidebar.
- [ ] Keyboard access and a table or text alternative for visual-only output.
- [ ] Page still shows a useful error state if the CDN is unreachable.

## 6. Services and alternatives

Server-side integrations (WhatsApp Cloud API, Razorpay, Stripe, Twilio, transactional email, Claude, Gemini via Vertex AI, automation platforms, OAuth2 library, CRMs, Slack/Telegram) and alternative platforms (Cloud Run, Firebase, Supabase, BigQuery/Cloud SQL, AppSheet, Looker Studio, Retool/Glide/Airtable) are compared in `reference/integrations.md`. The common thread: Apps Script cannot read webhook signature headers, so every inbound provider event is authenticated with a URL key and, for money or security events, re-fetched from the provider's API.
