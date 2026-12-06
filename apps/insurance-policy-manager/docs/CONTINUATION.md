# CONTINUATION — AKcelerateHQ Insurance Policy & Renewal Manager

## Version 0.3.0 (2026-11-20)

- The pass before sale: a renewed policy comes due again next year (it dropped off every renewal list), no commission rate or agent split assumed, WhatsApp templates only from what is on file, samples only into an empty copy with numbers that never repeat, claims with a real date of loss and amount, client totals from the policies in force ([CHANGES.md](CHANGES.md)). 31/31 on fakes and headless Chrome; not live-verified. **Next:** the Gumroad listing (`deployment/gumroad/listings/insurance-policy-manager.md`, every line against v0.3.0), guide, pack, then the unpublished draft.

## Version 0.2.0 (2026-11-16)

- Renewals that keep their premium and commission (with a history), each cover's real renewal deadline, the renewal WhatsApp, GST by the cover ([CHANGES.md](CHANGES.md)). 24/24 tests on fakes and headless Chrome; not live-verified. The published Preview template is older until the owner approves a re-push. An existing copy runs **Set up database sheets** once.

## Resume Prompt
```text
Continue AKcelerateHQ Insurance Policy & Renewal Manager (#28). Read docs/PRD.md,
docs/REVIEW.md, and docs/CONTINUATION.md. Verify with:
node tools/validate/run-app-tests.mjs --app insurance-policy-manager
npm run validate
Expect 0 errors.
```

## State
- Canonical 2-file architecture implemented.
- Database schemas: `Policies`, `Renewals`, `Claims`, `Clients`, `Commissions`.
- Full automated test suite covering units, business logic, offline fakes, and browser navigation.
- Local preview `localindex.html` compiled.
- Registered in `apps.json`, `catalog.json`, and CI workflows.
