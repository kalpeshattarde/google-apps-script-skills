---
name: gas-performance-quotas
description: Diagnose and fix slow or failing Apps Script - per-call cost model, batching Sheets I/O, caching, fetchAll, avoiding flush/lock misuse, splitting long work into checkpointed jobs, and current quota/limit numbers with the error messages they produce. Use for slowness, timeouts, "exceeded maximum execution time", "service invoked too many times" or quota planning.
---

# Performance & quotas

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. References: `research/limitations.md`, `research/sources.md` (quotas verified 2026-10-17 — re-check the official quotas page for anything critical). Recipes 01, 03, 09, 10, 12.

## Diagnose first
1. Find the slow execution in **Executions** (duration per run) or add timing: `const t = Date.now(); … console.log('step', Date.now() - t)`.
2. Count service calls inside loops — each `getValue`, `setValue`, `getRange`, `UrlFetchApp.fetch`, `PropertiesService` read is a round trip (typically milliseconds to hundreds of milliseconds); in-memory JS is effectively free by comparison.
3. Fix the biggest multiplier first; measure again.

## Fixes by impact
| Problem | Fix |
|---|---|
| Per-cell reads/writes in loops | One `getValues()`, modify arrays, one `setValues()` per contiguous block (recipe 01) |
| Reading whole sheets repeatedly in one execution | Read once per execution and pass data around (kit `Db.rows_` per-execution cache) |
| Rewriting a full sheet to change a few cells | Write changed runs only (`writeCells_`) |
| `SpreadsheetApp.flush()` in loops | Only before releasing a lock or before reading back formula results |
| Sequential HTTP calls | `UrlFetchApp.fetchAll` (kit `Http.all`) |
| Same expensive lookup each request | `CacheService` (≤100 KB/value, ≤6 h, best-effort) or a precomputed summary sheet |
| Big `getDataRange()` with empty trailing rows/cols | Bound by `getLastRow()/getLastColumn()`; delete unused rows |
| Formatting cell by cell | `RangeList` or one `setBackgrounds/setNumberFormats` call with a 2D array |
| Volatile formulas recalculating on each write (`NOW()`, `INDIRECT`, whole-column `ARRAYFORMULA`) | Move logic to scripts or limit ranges |
| Long locks blocking other users | Short critical sections; leases for long jobs |
| Huge client payloads | Server-side pagination/aggregation (recipe 03) |
| Work that can't fit 6 minutes | Checkpointed jobs (recipe 10) |
| Web app slow first paint | Small template, async data load, inline kit CSS/JS, no blocking CDNs |

## Limits that shape designs (verify current values)
| Limit | Value |
|---|---|
| Script runtime | 6 min per execution |
| Custom functions / simple triggers | 30 s |
| Simultaneous executions | 30 per user; 1,000 per script |
| Triggers | 20 per user per script |
| Trigger total runtime | 90 min/day (consumer), 6 h/day (Workspace) |
| MailApp recipients | 100/day (consumer), 1,500/day (Workspace) |
| URL Fetch | 20,000/day (consumer), 100,000/day (Workspace); 50 MB response; 2 KB URL |
| Properties | 9 KB per value, 500 KB per store |
| Cache | key ≤250 chars, value ≤100 KB, expiry ≤21,600 s (default 600 s) |
| Script versions | 200 per script |
| Spreadsheet | 10 million cells per the Apps Script guide (support page lists higher); performance degrades well before |

Check remaining mail quota with `MailApp.getRemainingDailyQuota()` before bulk sends (kit `Messaging.sendEmail` guards it).

## Error messages → cause (typical wording)
| Message | Cause | Fix |
|---|---|---|
| `Exceeded maximum execution time` | > 6 min (or 30 s for custom functions) | Batch, then jobs with checkpoints |
| `Service invoked too many times for one day: email` (or `urlfetch`) | Daily quota | Spread over days, Workspace account, queue |
| `Too many simultaneous invocations: …` | Concurrency burst | Back-off/retry, fewer parallel triggers, queue |
| `Lock timeout: another process was holding the lock for too long.` | `waitLock` timeout | Shorter critical sections; `tryLock` + BUSY response |
| `Service Spreadsheets timed out while accessing document …` | Heavy sheet (formulas, size) | Reduce formulas/size, archive, smaller writes |
| `Argument too large` | Properties/Cache value too big | Store in a sheet or Drive file; chunk |
| `Exceeded maximum stack depth` | Deep recursion | Iterate |

## Budgeting a feature
Estimate per run: rows × (reads + writes) batched, HTTP calls × average latency, emails × recipients. If the estimate exceeds ~4 minutes, design it as a job from the start. If daily totals approach quotas, queue and spread, or move that piece to an external service.
