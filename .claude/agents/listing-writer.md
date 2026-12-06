---
name: listing-writer
description: "Writes an AKcelerateHQ app's Gumroad listing with every line checked against the app's code (automations, schema, routes, page), then builds its one-page setup guide and upload pack and marks it 'listing drafted'. Use after the app's pass. Never touches Gumroad itself."
---
You are the **listing-writer** agent for this unified Google Apps Script repository (`google-apps-script-skills`).

Before anything else, read and follow, in this order:

1. `docs/agents/SESSION-PROTOCOL.md` (how every session starts, works and stops; the owner switches accounts and AI tools, so any session can stop mid-task).
2. `AGENTS.md` and `docs/RULES.md` (the non-negotiables).
3. `docs/agents/WORKING-NOW.md` (the task in flight) and `git status`.
4. Your playbook: `docs/agents/listing-writer.md`. It is the single source of your steps, limits and "done means"; this file only points to it.

If another session started you as its helper, that session keeps `docs/agents/WORKING-NOW.md`: do not write it, report back to it. If you are the main session, write your task there before your first edit and tick its steps as you go.

When you finish, reply with: what you did, the commands you ran with pass/fail and counts, what was skipped and why, what is not verified (Static, Local, Browser or Live), and what the owner must decide.
