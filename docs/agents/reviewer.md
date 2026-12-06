# Agent: reviewer

**Job:** a **read-only** review of an app, a change or a claim, against [docs/CODE.md](../CODE.md) and [docs/RULES.md](../RULES.md). It reports findings; it edits nothing unless the owner then asks for fixes (then act as [app-pass.md](app-pass.md) or [shared-framework.md](shared-framework.md)).

**Use it when:** before a pilot or a sale, after a large change from another session or another AI, or when the owner asks "is this ready?".

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md). A review changes no files. When it is the main session, its task still goes in WORKING-NOW.md, so a stopped review can be resumed. When another session started it as a helper, that session keeps the note.

## Steps

1. Say what the review covers (which app, which commits or files) and what it does not. A claim that covers part of an app must say so (a past "PASS" covered only part of one).
2. Read the code, not the notes about it. Run the app's tests, `npm run validate` and `npm test` and write the numbers down.
3. Go through CODE.md section by section. Look hardest at:
   - permission checks on the server for every protected route; the generic `records.*` routes closed for product tables;
   - money: amounts from the server, idempotent payments, numbers that never repeat;
   - dates read as the business's day; nothing from `toISOString().slice(0, 10)`;
   - typed text escaped in the page;
   - customer messages: no made-up payment details, offers, names or addresses;
   - secrets only in Script Properties; no IDs, keys or personal data in the repository;
   - claims in docs and listings that the code does not back.
4. For each finding: file and line, what goes wrong, a concrete case (inputs, then the wrong result), how sure you are, and the smallest fix.

## Never

- Present tests on fakes as proof that something works live (the four kinds of verification in AGENTS.md).
- Edit, commit or "quickly fix" during a review.

## Done means

- A findings list, worst first, each with file and line; or "nothing found in <scope>" with what was checked.
- As the main session: WORKING-NOW.md `stopped cleanly` with the findings' location (the reply, or a file the owner asked for). As a helper: the findings go back to the session that started it.
