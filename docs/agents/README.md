# AI agents: switching accounts and AI tools without losing work

**For:** the AKcelerateHQ owner and anyone who runs an AI on this folder. No technical background needed. Words you may not know are in the [glossary](../getting-started/START_HERE.md#glossary-every-word-you-will-meet).

## Quick start

When you open a new AI session (another account, or another AI tool), paste this as your first message:

```text
Continue the AKcelerateHQ work in this folder. Follow docs/agents/SESSION-PROTOCOL.md:
read AGENTS.md and docs/agents/WORKING-NOW.md first, check git status, then continue
the task in WORKING-NOW.md as the agent it names.
```

To give a session a particular job, add one line, for example: `Act as the app-pass agent for salon-spa-manager.`

Before you switch away from a session that is still working, type **checkpoint**. It saves where it stopped and stops. If it ran out before you could, that's fine: the next session follows the trail (step 3 below).

## What this is, in one minute

- An **AI agent** here is an AI session with one clear job and a written rule book for that job, called a **playbook**. Each playbook is a plain text file (Markdown) in this folder, so any AI can read it: Claude, ChatGPT's Codex, Gemini, Cursor, Copilot and others.
- **WORKING-NOW.md** is a sticky note on the folder: what is being done right now, the steps already done, the files touched. Every AI writes on it **before** it starts changing things, and ticks steps off as it goes. If an account runs out halfway, the next AI reads the note and carries on.
- **docs/CONTINUATION.md** is the long diary of everything done so far. The sticky note is only today's task.

## The agents

| Ask for | When | What it does | Playbook |
|---|---|---|---|
| **app-pass** | An app is next to be sold, or something in one app is wrong | Checks the app does its trade's main job right, that money is recorded right, and that every message to a customer is true; fixes what is wrong, with tests | [app-pass.md](app-pass.md) |
| **listing-writer** | After an app's pass | Writes its Gumroad sales page, checking every line against the app; builds its setup guide and upload pack | [listing-writer.md](listing-writer.md) |
| **gumroad-uploader** | You say "create the draft for `<app>`" or "publish `<app>`" | Creates and fills the product on Gumroad as an unpublished draft; publishes only when you say so | [gumroad-uploader.md](gumroad-uploader.md) |
| **template-publisher** | You say "push the templates" | Updates the copyable apps on Google; stops if this PC lacks the list of template IDs | [template-publisher.md](template-publisher.md) |
| **shared-framework** | A fix belongs to every app | Changes the shared engine once and copies it into all apps, then tests them all | [shared-framework.md](shared-framework.md) |
| **reviewer** | Before a sale or pilot, or after a big change | Reads and reports problems; changes nothing | [reviewer.md](reviewer.md) |
| **release-keeper** | You say "checkpoint", "commit" or "push" | Runs the checks, writes the diary, and commits or releases only when you ask | [release-keeper.md](release-keeper.md) |

Every agent also follows the shared rules: [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md), [AGENTS.md](../../AGENTS.md), [RULES.md](../RULES.md).

## How each AI tool finds the rules

You don't need to do anything: each tool reads its own file when it opens this folder, and each of those files points here.

| AI tool | Reads first |
|---|---|
| Claude Code (any account) | `CLAUDE.md`, and the agents as ready-made helpers in `.claude/agents/` |
| Codex (OpenAI), Cursor, Windsurf, Amp, Jules, Zed and most others | `AGENTS.md` |
| Gemini CLI, Google Antigravity | `GEMINI.md` |
| GitHub Copilot | `.github/copilot-instructions.md` |
| A chat website with no access to this folder (claude.ai, chatgpt.com) | Nothing by itself: it cannot see the files. Paste the quick-start message **and** the contents of WORKING-NOW.md, and expect it to advise rather than edit. |

## Steps when you switch

1. **In the old session** (if it is still running): type `checkpoint`. Wait until it says it stopped.
2. **Open the new session** in the same repository root folder.
3. **Paste the quick-start message.** The new AI reads the sticky note, looks at which files changed but were not saved to git yet, runs the checks, and tells you where it will continue.
4. **Run one AI at a time in this folder.** Two AIs editing at once overwrite each other's work. If the new AI says another session looks active, close the other one first.

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| Two AIs working in the folder at once | Each overwrites the other's files | Close one; ask the remaining one to check `git status` and WORKING-NOW.md |
| Starting the new session with only "continue" | It may read the long diary and miss today's task | Paste the quick-start message |
| Asking a new session to "commit and push" without reading | It may include another session's half-done work | Ask it to show `git status` first; the release-keeper playbook does this |
| A chat website "continuing" the work | It cannot see the files and may invent their contents | Use a tool that opens the folder (Claude Code, Codex, Gemini CLI, Cursor) |
