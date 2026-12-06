# Session protocol: for every AI, every account

The owner moves this work between several accounts of the same AI and between different AI tools (Claude Code, Codex, Gemini, Cursor, Copilot and others). Any session can stop in the middle of a task when its account runs out. The next session starts with **no memory**. This protocol makes sure nothing is lost or done twice. It adds to [AGENTS.md](../../AGENTS.md) and [RULES.md](../RULES.md) and never relaxes them.

## 1. Start (before any edit)

1. **Read, in order:** [AGENTS.md](../../AGENTS.md), [WORKING-NOW.md](WORKING-NOW.md), then the **latest checkpoint** in [docs/CONTINUATION.md](../CONTINUATION.md) (the first "Latest checkpoint" section; the file is long, so do not read it all), [RULES.md](../RULES.md), and the playbook of the agent you will act as (section 4).
2. **Look at the folder's real state:**
   ```bash
   git status --short
   git log --oneline -5
   git diff --stat
   ```
   Changed files that are not committed are the last session's half-done work, or another session's. Compare them with WORKING-NOW.md's "Files touched".

   **Files outside this repository do not travel with git.** The Gumroad setup guides and upload packs (`../AKcelerateHQ-Template-Apps/Gumroad/`), the template registry (`deployment/templates/deployments/registry.json`, git-ignored), tour videos and covers stay on the PC that made them. On another PC they can be missing or older (2026-11-20: the guides built on the other machine were not on this one). Rebuild what a command makes (the playbooks name them); ask the owner for the rest, and never push templates from a PC without the registry.
3. **Is another session still working here?** If WORKING-NOW.md says `in progress`, was updated less than about 30 minutes ago, and files keep changing (run `git status` twice, a minute apart), **stop and ask the owner** before editing. Two AIs editing one folder overwrite each other (it happened on 2026-11-15). If the owner switched accounts, the old session has stopped: take its task over.
4. **Measure; don't trust the notes:** `npm run validate` and `npm test` (expect the numbers the latest checkpoint gives). A failure you did not cause goes into WORKING-NOW.md before you start.
5. **Continue the task in WORKING-NOW.md** unless the owner asks for something else. If they do, write the new task there first, and keep the old one under "Queue after this task".

## 2. During the work

- **Write before you edit.** Before the first edit of a task, fill WORKING-NOW.md: status `in progress`, the time, your tool and model (no personal e-mail addresses), the agent, the task, its steps as unticked boxes, the files you will touch. A session that stops mid-task then leaves a trail.
- **Tick each step as it is done**, and add each file you touch. Keep it short: what, not how.
- **One writer.** Only the main session writes WORKING-NOW.md. A helper it starts (a Claude Code subagent, a background task) reports back to it instead.
- **One app at a time.** Finish it (tests green, docs updated) before the next.
- **Never commit, push, publish, send or share** unless the owner asked in this session (AGENTS.md "Git", RULES.md "Outward actions").

## 3. End (or when the owner says "checkpoint")

1. Run the checks again: `npm run validate`, `npm test` (or the app's own `node --test "tests/*.test.mjs"` if only one app changed, then the full suite before saying "done").
2. **Checkpoint:** the product's `docs/CHANGES.md` and `docs/CONTINUATION.md`; the factory [CHANGES.md](../CHANGES.md) and a new "Latest checkpoint" section at the top of [CONTINUATION.md](../CONTINUATION.md) (rename the old one "Previous checkpoint"). Say what was run, pass/fail, what was skipped and why, what is not verified (the four kinds in AGENTS.md).
3. **WORKING-NOW.md:** status `stopped cleanly`, every box ticked or explained, "Next steps" = what the next session should do first.
4. Tell the owner, in plain words, what changed and what they need to decide.

If you are about to run out (a long task, a usage warning), do step 3's WORKING-NOW.md update **first**: it is the one thing the next session cannot rebuild.

## 4. Agents (roles)

Act as the agent whose job fits the task; read its playbook before you start. Each is a plain Markdown file, so every AI can follow it. Claude Code also has them as subagents (`.claude/agents/`, same names).

| Agent | Job | Playbook |
|---|---|---|
| `app-pass` | The pass before an app is sold: its trade's core rule, its money, every word it sends customers; fixes with tests | [app-pass.md](app-pass.md) |
| `listing-writer` | A Gumroad listing checked line by line against the app's code; its setup guide and upload pack | [listing-writer.md](listing-writer.md) |
| `gumroad-uploader` | Gumroad drafts through the connector, only with the owner's go; read back after every change | [gumroad-uploader.md](gumroad-uploader.md) |
| `template-publisher` | Pushing the copyable templates to Google, only from the PC that holds the template registry | [template-publisher.md](template-publisher.md) |
| `shared-framework` | Changes to the framework in `shared/`, synced to every app | [shared-framework.md](shared-framework.md) |
| `reviewer` | A read-only review against CODE.md and RULES.md; findings with file and line | [reviewer.md](reviewer.md) |
| `release-keeper` | Checks, checkpoints, commits and releases, only when the owner asks | [release-keeper.md](release-keeper.md) |

## 5. Status words in WORKING-NOW.md

| Status | Meaning | Next session does |
|---|---|---|
| `in progress` | A session is working, or stopped without warning | Section 1, step 3; then continue from the unticked boxes and `git diff` |
| `stopped cleanly` | The last session finished and checkpointed | Start the "Next steps" or the queue |
| `blocked on owner` | Waiting for a decision only the owner can make | Ask the owner the question written there; do not guess |
