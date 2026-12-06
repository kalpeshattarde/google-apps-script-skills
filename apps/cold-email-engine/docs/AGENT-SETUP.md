# AI Agent Setup Guide — AKcelerateHQ Outreach OS

Guide for setting up and running AI coding agents (**Google Antigravity, Claude Code, Gemini CLI, Cursor, OpenAI Codex, GitHub Copilot**) on the **AKcelerateHQ Cold Email & Multi-Channel Outreach Engine** repository.

---

## 1. Fast Agent Onboarding (One-Minute Setup)

When starting a new conversation or agent session on this repository:

1. **Verify Runtime & Dependencies:**
   Node.js 20+ required.
   ```powershell
   node -v
   npm test
   ```
   *Expected outcome:* All unit and integration tests must pass cleanly.

2. **Check Operational Memory & State:**
   - Read [`CONTINUATION.md`](CONTINUATION.md) to inspect active tasks, recent commits, and next actions.
   - Read [`MEMORY.md`](MEMORY.md) to review critical platform lessons (Multi-Account 404 fix, threading headers, Hostinger rate limits, reply scanner rules).
   - Read [`CONNECTED_SHEETS.md`](CONNECTED_SHEETS.md) before making changes to Google Sheets schema or column indices.

3. **Verify Git Branch:**
   Ensure you are on `main` and working copy is clean:
   ```powershell
   git status
   ```

---

## 2. Agent Instruction Files by Platform

Different AI coding assistants look for agent instruction files in specific locations. This repository maintains parity across all supported agents:

| Agent / IDE | Primary Instructions File | Additional Context |
|---|---|---|
| **Google Antigravity** | [`GEMINI.md`](../GEMINI.md), [`AGENTS.md`](../AGENTS.md) | Antigravity built-in tools, workspace rules |
| **Gemini CLI** | [`GEMINI.md`](../GEMINI.md) (imports [`AGENTS.md`](../AGENTS.md)) | Terminal workflow, clasp commands |
| **Claude Code** | [`AGENTS.md`](../AGENTS.md) / `CLAUDE.md` | Session rules, context limits |
| **Cursor IDE** | `.cursorrules` / [`AGENTS.md`](../AGENTS.md) | In-editor inline edits, tests |
| **OpenAI Codex** | [`AGENTS.md`](../AGENTS.md) | Terminal execution |
| **GitHub Copilot** | `.github/copilot-instructions.md` / [`AGENTS.md`](../AGENTS.md) | Code completion and pull requests |

---

## 3. Core NPM Commands

Agents should execute standard npm scripts rather than custom one-off invocations:

```powershell
npm test                # Run every engine, AI writer, copy and Lead Finder test (node:test)
npm run test:ui         # Run headless Chrome UI verification for all HTML pages
npm run build:sheet     # Build dist/AKcelerateHQ-Outreach-Sheet.xlsx from master leads
npm run finder          # Start the Lead Finder local web server (port 3000)
npm run gas:push        # Push Apps Script code to Google via clasp
npm run gas:release -- <target>     # Clasp push + update version deployment
```

---

## 4. Agent Operational Guardrails

All AI coding assistants operating on this codebase must adhere strictly to these non-negotiable boundaries:

1. **Test Verification Required:** Never report a task as complete without running `npm test` and confirming every test passes.
2. **Preserve Load Order Safety:** All files inside `src/` share a single global scope. Do not create circular top-level dependencies or top-level variable declarations that read another file's constants before evaluation.
3. **No Hardcoded Secrets:** Never commit Hostinger Mail API tokens, Google service account keys, or private web app URLs to git. Use Apps Script `Script Properties` (`PropertiesService.getScriptProperties()`).
4. **Preserve Database Columns:** In `src/Config.gs`, columns are found by header name through `COLS` (several accepted names per column). Adding or renaming a column requires updating both `COLS` in `Config.gs` and `docs/CONNECTED_SHEETS.md`.
5. **Anti-AI Copy Rules:** The copywriter module (`lib/copywriter.js`) enforces strict conversational authenticity: no em dashes (`—`), no hype words ("delve", "testament", "skyrocket"), no claims of "free" pilots, and strict word count ceilings.

---

## 5. Deployment Workflow (Clasp & Production)

To deploy Apps Script code to the active Google Apps Script project:
```powershell
# 1. Ensure tests pass locally
npm test

# 2. Push to Google Apps Script
npm run gas:push

# 3. Update active deployment version
npm run gas:release -- <target>
```
For manual script inspection:
```powershell
npm run gas:open
```
