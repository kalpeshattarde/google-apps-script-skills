# Build in public: tweet drafts from our commits (git2tweet)

**For:** the owner. No technical background needed.

**What it does:** after we save work to this repository (a *commit*), one command writes a short tweet about what changed. You read it, change it if you like, and X opens with the text filled in. **Nothing is posted until you press Post on X yourself.**

The tool is [git2tweet](https://github.com/Vex-15/git2tweet) (free, MIT licence). It was reviewed line by line on 2026-11-15 (commit `d79bf51`). The copy on this PC was built from the one you downloaded to `Downloads\git2tweet-main`, after checking that it is identical to the reviewed version.

## What is already set up (2026-11-15)

- The tool is installed for your Windows user (`git2tweet`, also `git tweet`), built from your download. The built files are in `Downloads\git2tweet-main\dist`; keep them if you want to reinstall without the internet.
- This repository has its reminder: after each commit you see one line, `git2tweet: tweet this? Run git tweet`. The reminder only prints; it never blocks a commit and sends nothing.
- **Still to do (once, by you):** choose where the drafts are written. Choose one of the two options below.

## Set up once: choose where drafts are written

**Option A: Groq (free, online).** Simplest.

1. Make a free key at [console.groq.com](https://console.groq.com) (API Keys → Create).
2. In a terminal in this folder, run `git2tweet config`. Answer `groq`, press Enter for the model, then paste the key (it stays hidden). The key is saved on this PC only, never in the repository.

What leaves the PC: the commit message and up to 6,000 characters of the change go to Groq to write the draft. Patterns that look like passwords and keys are blanked out first, and files such as `.env` or `*.key` are never sent.

**This repository is private on GitHub.** With Groq, the changes you draft tweets about are read by Groq, an outside company. To keep every change on this PC, choose Option B.

**Option B: Ollama (on this PC, nothing leaves it).** Slower, needs a bigger computer.

1. Install [Ollama](https://ollama.com), then run `ollama pull llama3.1`.
2. Reinstall the tool with Ollama support: `uv tool install --reinstall "git2tweet[ollama] @ git+https://github.com/Vex-15/git2tweet.git@d79bf51"`
3. Run `git2tweet config` and answer `ollama`.

## Every day

1. After a commit, run `git tweet`. For an older commit: `git tweet <commit id>` (the 7 characters in `git log --oneline`).
2. Read the draft, then press:
   - `y`: X opens with the draft. Check it and press **Post**.
   - `n`: do not tweet this commit (it will not ask again).
   - Enter: cancel, nothing happens.
   - or type your own version (up to 280 characters) and press Enter: X opens with your text.
3. It asks "Did you press Post on X?". Answer `y` so it does not offer that commit again.

Tiny commits (typos, formatting) are skipped. `git tweet --no-skip` writes a draft anyway.

**Tip:** our readers are business owners, not programmers. Edit drafts to say what a business gets: "Clinics can now show patients their token number on a waiting-room screen" works better than "added a queue board route".

## Rules

- **Only this repository.** Never use it in a client's repository: client code and data must not go to an online AI.
- **Never tweet client details:** names, data, IDs or anything from a client project. Drafts come from commit messages, so write commit messages that are fine to read in public.
- **AI sessions never run `git tweet` or `git2tweet`.** Posting is the owner's decision. The reminder line after a commit can be ignored by them.

## Turn it off

- Remove the reminder: `git2tweet init --remove`
- Remove the tool: `uv tool uninstall git2tweet`
- Your saved settings: `git2tweet config --show` (the key is shown as `****` plus its last 4 characters).
