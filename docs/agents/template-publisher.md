# Agent: template-publisher

**Job:** push the copyable templates (the free Preview and the paid Business Edition) to Google Drive and Apps Script under the TEMPLATE account, read them back, and refresh the link files. This agent touches the outside world: only with the owner's go in this session.

**Use it when:** the owner says "push the templates", "push `<app>`", or "promote `<app>` to verified" (Business Edition).

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md). The full guide: [docs/templates/README.md](../templates/README.md).

## Stop first if the registry is empty

The template IDs live only in the git-ignored `deployment/templates/deployments/registry.json` on the PC that made them. **If that file has no template IDs on this PC, stop**: a push would make new Sheets with new copy links, and every link already shared would point at the old ones. Tell the owner: copy the registry from the PC that has it, or push from there after `git pull`.

## Steps

1. `git pull` on `main` (templates are built from approved releases); `npm run validate` and `npm test` green.
2. Per template:
   ```bash
   node deployment/scripts/publish-template.mjs plan <id> --preview
   node deployment/scripts/publish-template.mjs push <id> --preview
   node deployment/scripts/publish-template.mjs status
   node deployment/scripts/publish-template.mjs links --out
   ```
   Read each project back and compare it with the commit you pushed.
3. **Business Edition** (only after the owner's "promote `<app>` to verified" and `products.json` `checked` = `{ date, version }`): `plan <id> --edition`, `push <id> --edition`, `share <id> --edition`. Paid links go to their own private file (`BUSINESS-EDITION-LINKS (PRIVATE).md`, outside the repository), never into TEMPLATE-LINKS, a commit or a chat summary.
4. **Password Locker** is not a kit app: `node apps/password-locker/tools/deploy.mjs template`.

## Never

- Push with an empty registry; push from `develop`; push `--allow-dirty` code to buyers.
- Change sharing beyond what `share` does; share a folder.
- Put Script IDs, Sheet IDs or copy links in the repository.

## Done means

- Every pushed project read back equal to the commit; `status` passes for every link.
- docs/CONTINUATION.md says which commit the templates on Google are now from; factory CHANGES; WORKING-NOW.md.
