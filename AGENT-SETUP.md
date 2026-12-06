# Use the kit from any AI agent

How to make the kit's 72 skills (the `google-apps-script` master skill plus 71 `gas-*` skills across [9 Use-Wise Categories](SKILL-CATEGORIES.md)) available in **Claude Code, OpenAI Codex, Google Antigravity, Gemini CLI, Cursor and GitHub Copilot** — or in any other tool that reads Markdown. For what the skills do, see [README.md](README.md#the-skills); for how to brief an assistant, [PROMPT-GUIDE.md](PROMPT-GUIDE.md).

The skills follow the open [Agent Skills](https://agentskills.io/specification) format (a folder with a `SKILL.md` that has a `name` and a `description`), which all six agents read. Folder locations below were checked against each vendor's documentation on **2026-10-21**; they change, so the sources are listed at the end and in [research/sources.md](research/sources.md#ai-agents-and-skills).

---

## 1. Install in one command

From the kit folder (Node.js 22+):

```powershell
node tools/install-skills.mjs --agent all --dry-run     # see what would change
node tools/install-skills.mjs --agent all               # every agent, for all your projects
node tools/install-skills.mjs --agent all --check       # verify later (exit code 1 if something is wrong)
```

Pick agents with a comma list instead of `all`: `claude`, `codex`, `antigravity`, `gemini`, `cursor`, `copilot`. `node tools/install-skills.mjs --list` prints every agent's folders.

| Option | Effect |
|---|---|
| `--scope user` (default) | Your home folder — the skills work in every project on this computer |
| `--scope project --project ..\my-app` | Only that project (agents also read these folders from parent folders up to the repo root) |
| `--mode link` (default) | Symbolic links (directory junctions on Windows — no admin rights or Developer Mode needed). Kit updates apply at once |
| `--mode copy` | Real copies, for sandboxes, containers and agents that cannot reach your disk through a link. Re-run after you update the kit; `--check` reports `stale-copy` |
| `--skills gas-html-service,gas-sheets-database` | Only some skills; the master skill `google-apps-script` is always added because every skill uses it |
| `--uninstall` | Removes what the installer made — links into this kit and marked copies — and nothing else |

The installer never replaces or deletes a folder it did not create: an existing skill of yours with the same name is reported and left alone, and so is an installed copy that someone edited.

## 2. Where each agent looks

| Agent | Project skills | Personal skills | Call a skill | Reads instructions from |
|---|---|---|---|---|
| **Claude Code** | `.claude/skills/` | `~/.claude/skills/` | `/gas-ui-ux-builder` (as a plugin: `/gas:gas-ui-ux-builder`), or just ask | `AGENTS.md` was loaded by Claude Code in this repo on 2026-10-21; `CLAUDE.md` is its documented file |
| **OpenAI Codex** | `.agents/skills/` (current folder up to the repo root) | `~/.agents/skills/` | `$gas-ui-ux-builder` or `/skills`, or just ask | `AGENTS.md` |
| **Google Antigravity** | `.agents/skills/` | `~/.gemini/config/skills/` (all Antigravity products) | Picked from the description when relevant | Not stated in the codelab; this repo has `AGENTS.md` and `GEMINI.md` |
| **Gemini CLI** | `.agents/skills/` or `.gemini/skills/` | `~/.agents/skills/` or `~/.gemini/skills/` | Picked from the description; `/skills list` shows them, `/skills reload` refreshes | `GEMINI.md` (this repo's imports `AGENTS.md`) |
| **Cursor** | `.agents/skills/`, `.cursor/skills/` (also reads `.claude/skills/`, `.codex/skills/`) | `~/.agents/skills/`, `~/.cursor/skills/` (also `~/.claude/skills/`, `~/.codex/skills/`) | `/gas-ui-ux-builder`, or just ask | — |
| **GitHub Copilot** | `.agents/skills/`, `.github/skills/`, `.claude/skills/` | `~/.agents/skills/`, `~/.copilot/skills/` | Picked from the description (cloud agent, CLI, IDE agent mode) | `AGENTS.md`, `.github/copilot-instructions.md` |

So two folders reach all six agents: **`.agents/skills/`** (Codex, Antigravity, Gemini CLI, Cursor, Copilot) and **`.claude/skills/`** (Claude Code) — plus `~/.gemini/config/skills/` for Antigravity's personal skills. That is what `--agent all` writes.

> Gemini CLI's documentation says it was replaced by Antigravity CLI on 2026-06-18. The `gemini` target stays for existing installs; new setups can use `antigravity`.

## 3. What gets installed

```
<agent skills folder>/
  google-apps-script/      → the kit folder itself (master skill + templates/, recipes/, catalog/, tools/, skills/ …)
  gas-api-integrations/    → <kit>/skills/gas-api-integrations
  gas-app-blueprints/      → <kit>/skills/gas-app-blueprints
  …                          one entry per skill, 28 in total
```

Every `gas-*` skill begins with the same line: *"Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../`"*. Installed side by side, `../google-apps-script/` is the kit; inside this repository, `../../` is. Either way the agent reaches `templates/`, `recipes/`, `catalog/` and `tools/` without any tool-specific variable.

The master skill (`google-apps-script`) is the router: its table sends each kind of task to one `gas-*` skill. Agents that only load skills on demand still find the right one through the descriptions.

## 4. Per agent

### Claude Code

- **Personal skills (recommended):** `node tools/install-skills.mjs --agent claude` → `/gas-project-audit`, `/gas-app-blueprints`, …
- **Plugin from this folder:** `claude --plugin-dir "<kit folder>"` → `/gas:gas-project-audit`, …
- **Plugin marketplace:** the repository includes `.claude-plugin/marketplace.json`, so people with access to the GitHub repository can run `/plugin marketplace add kalpeshattarde/google-apps-script-skills` and then `/plugin install gas@gas-kit`. The file follows the documented format; it has not been run through `claude plugin validate` yet (the `claude` command was not available where it was written).
- An older install made with the README's junction (`~/.claude/skills/google-apps-script` → kit) is recognised as this kit's link, so re-running the installer keeps it.
- Use one route (personal skills or plugin), not both, or Claude Code lists each skill twice under different names.

### OpenAI Codex

- `node tools/install-skills.mjs --agent codex` (→ `~/.agents/skills/`). Codex follows symlinked skill folders.
- **Codex gets the master skill only.** Codex also finds skills inside sub-folders, so with the usual layout it listed every `gas-*` skill twice (once next to the master, once inside it) — and with 60 entries it shortened every description to about 300 characters, cutting off the "Use when…" part. Its docs say duplicates are not merged and that long lists get shorter descriptions. A skills folder used only by Codex therefore gets `google-apps-script/` alone, and Codex still lists all 28 skills once, with full descriptions (checked with `codex debug prompt-input`, Codex CLI 0.162, 2026-10-21). If you also install for Gemini CLI, Antigravity, Cursor or Copilot into the same `.agents/skills/` folder, the full layout is used and Codex shows duplicates (harmless).
- Call a skill with `$gas-sheets-database` or pick it from `/skills`; Codex also chooses one from its description.
- Codex reads only the names and descriptions until it uses a skill. That list is budgeted at 2 % of the context window (8,000 characters when the window is unknown); the kit keeps each description under 400 characters for this reason.
- In an app project, put your project rules in `AGENTS.md` ([PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md#6-tell-your-ai-tool-about-the-kit)). Codex reads up to 32 KiB of `AGENTS.md` files by default.

### Google Antigravity

- `node tools/install-skills.mjs --agent antigravity` (→ `~/.gemini/config/skills/`, documented as shared by Antigravity, Antigravity IDE and Antigravity CLI). For one project: `--scope project` (→ `.agents/skills/`).
- Only `description` is mandatory in Antigravity; the kit's skills also carry `name`, which matches each folder.
- Skills load on demand from their descriptions. Mention the skill by name ("use the gas-project-audit skill") to steer it.

### Gemini CLI

- `node tools/install-skills.mjs --agent gemini` (→ `~/.agents/skills/`, which Gemini CLI reads as an alias of `~/.gemini/skills/`, and which takes precedence).
- `/skills list` shows them; run `/skills reload` after installing in a running session; `/skills disable <name>` hides one.
- This repository's `GEMINI.md` imports `AGENTS.md` (`@./AGENTS.md`), so Gemini follows the same maintenance rules as other agents.

### Cursor

- `node tools/install-skills.mjs --agent cursor` (→ `~/.agents/skills/`). Call one with `/gas-ui-ux-builder`.
- Cursor also reads the Claude Code and Codex folders. If you install for Claude Code **and** for Cursor, Cursor may list each skill twice — install for one of them only, or keep the Claude Code install as a plugin.

### GitHub Copilot

- `node tools/install-skills.mjs --agent copilot` (→ `~/.agents/skills/`), or `--scope project` for a repository (→ `.agents/skills/`). Copilot's personal skills work where the surface supports them (Copilot CLI, IDE agent mode); for the cloud agent, install them in the repository.
- Copilot also reads `.claude/skills/` in a repository; the duplicate note under Cursor applies.

### Any other assistant

- **Reads files but has no skills:** tell it to start with `<kit>/SKILL.md` (the routing table), then the `skills/<name>/SKILL.md` that the table names. Paths in those files are relative to the kit folder.
- **Chat only (no files):** upload [App Script Skills.md](App%20Script%20Skills.md) (one self-contained playbook) and paste the files you are changing; you run the tests and paste results back.

## 5. Skills inside an app project (shared with a team)

`--scope project --project <app folder>` puts the skills in that project's `.agents/skills/` and `.claude/skills/`, so anyone opening the project in a supported agent gets them. Links point at *your* kit folder, so either:

- keep them out of git — add `.agents/skills/google-apps-script/`, `.agents/skills/gas-*/` and the same under `.claude/skills/` to the project's `.gitignore` — and let each person run the installer, or
- commit real copies: `--mode copy` (about 5 MB; re-run after kit updates).

Never install into the kit folder itself — a link from inside the kit back to the kit would loop, so the installer refuses.

## 6. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| The agent doesn't list the skills | It loaded its skill list before you installed | Start a new session (Gemini CLI: `/skills reload`) |
| `--check` says `broken-link` | The kit folder moved or was renamed | Re-run the install command from the kit's new location |
| `--check` says `stale-copy` | The kit changed after a `--mode copy` install | Re-run the same install command |
| `--check` says `modified-copy` | Someone edited an installed copy | Move the edits into the kit (so they are kept), delete that folder, re-run |
| `--check` says `foreign` or `foreign-link` | A folder with a kit skill's name was not made by this kit | Rename or remove it, or skip that skill with `--skills` |
| The same skill shows twice | Two install routes (plugin + personal skills), or Cursor/Copilot reading both `.claude/skills/` and `.agents/skills/` | Keep one route per agent |
| A skill can't find `templates/…` | It was copied alone, without `google-apps-script/` next to it | Install with the installer (it always adds the master skill), or copy both folders |

## 7. For skill authors

Rules for writing or changing a skill so it keeps working everywhere are in [AGENTS.md](AGENTS.md#skills-skillsnameskillmd): only the standard frontmatter keys, a description under 400 characters, the portable kit-root line, no agent-specific variables or `/gas:` commands inside skills, under 500 lines. `tests/static.test.mjs` checks all of it; `tests/install-skills.test.mjs` checks the installer.

## Sources

Checked 2026-10-21: [Agent Skills specification](https://agentskills.io/specification) · [Claude Code skills](https://code.claude.com/docs/en/skills) · [Claude Code plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) · [OpenAI Codex: Agent Skills](https://developers.openai.com/codex/skills) · [Codex: AGENTS.md](https://developers.openai.com/codex/guides/agents-md) · [Antigravity skills codelab](https://codelabs.developers.google.com/getting-started-with-antigravity-skills) · [Gemini CLI: Agent Skills](https://geminicli.com/docs/cli/skills/) · [Gemini CLI: GEMINI.md](https://geminicli.com/docs/cli/gemini-md) · [Cursor: Agent Skills](https://cursor.com/docs/skills) · [GitHub Copilot: about agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills).
