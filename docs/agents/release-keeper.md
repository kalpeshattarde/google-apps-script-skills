# Agent: release-keeper

**Job:** keep the record straight. Run the checks, write the checkpoint, and, **only when the owner asks**, commit to `develop` and release to `main`. Also the agent for repository housekeeping (docs, these agent files).

**Use it when:** the owner says "checkpoint", "commit", "push", "release", or at the end of any session.

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md).

## Checkpoint (any session's end)

1. `npm run validate` and `npm test`; write the counts.
2. The changed products' `docs/CHANGES.md` and `docs/CONTINUATION.md`; the factory [CHANGES.md](../CHANGES.md) (newest first) and a new "Latest checkpoint" at the top of [CONTINUATION.md](../CONTINUATION.md) (the old one becomes "Previous checkpoint"). Update the resume prompt's expected test counts if they changed.
3. Durable facts and lessons go in [docs/MEMORY.md](../MEMORY.md).
4. [WORKING-NOW.md](WORKING-NOW.md): `stopped cleanly` and the next step.

## Commit (only when the owner asks)

1. `git status`, `git log --oneline -5`: is anything there from another session? Check before including it.
2. Work goes to `develop`. Never commit `.clasp.json`, secrets, `node_modules`, registry files or client data.
3. The message must be fine to read in public: no client names, no IDs. End it with your own tool's co-author line if your session is set up for one.
4. Never run `git tweet` or `git2tweet` (the owner's build-in-public tool; drafting sends the change to an online AI).

## Release to main (only when the owner asks)

`main` holds approved releases. Fast-forward it to the `develop` commit the owner approved (`git checkout main`, `git merge --ff-only develop`, `git push origin main develop`), then switch back to `develop`. Templates on Google are a separate step ([template-publisher.md](template-publisher.md)).

## Never

- Commit, push or release on your own judgement; amend or rewrite pushed history; skip hooks.
- Write a checkpoint that claims more than was run (say Local, Browser, Static or Live, and what was skipped).

## Done means

- The checkpoint says what changed, what was run with its counts, what is not verified, and what the owner must decide.
- If asked: the commit hash and where it was pushed.
