# Finance Phase 1 report: Odoo-style accounting in the workshop flow

Date: 2026-11-07 · Branch: `claude/salis-finance-orchestration-15fqve` · PR #243 · Packages F1-01 … F1-09

**Status: merged to `main` on 2026-11-12 as `15e90da36` (merge commit, per-package history kept).** It was merged on local verification (server 321 files / 5,178 passed / 1 skipped; app 362 files / 6,378 passed; 155 migrations; docs gate), because GitHub Actions failed on every commit, `main` included, with no logs. No green CI backs the merge.

## Outcome
All nine Phase 1 packages are landed, one commit each (`finance(F1-0x): …`), each built in its own implementer session, reviewed (database, code and test review), verified on a fresh database and recorded in `docs/finance/packages/F1-0x.md`.

| Package | Tasks | Migration |
|---|---|---|
| F1-01 Chart of accounts model and groups | A1–A3 | 0147 |
| F1-02 Saudi garage template + seed at sign-up | A4, A5 | none |
| F1-03 Journals, default accounts, gapless sequences | A6–A8 | 0148 |
| F1-04 Moves and items | A9, A10 | 0149 |
| F1-05 Partners and payment terms | B1–B5 | 0150 |
| F1-06 Taxes and invoices as moves | D2, C1–C3 | 0151 |
| F1-07 Payments, matching, cash/bank journals, on-account | C4–C7, D1 | 0152 |
| F1-08 Import from Odoo | G1–G3 | 0153 |
| F1-09 UX shell, roles, core reports, cleanup | H1–H4, H6, H7, F1, F2 | none |

## Gate evidence (fresh database reset at the F1-09 tree, 2026-11-07)
- `server/`: typecheck clean; `check-migrations` OK (154 migrations, tip snapshot 0153); full `npm test` 318 files, 5,141 passed, 1 skipped (pre-existing).
- `packages/contract/`: typecheck clean; 14 files, 150 passed.
- `app/`: `npm run gates` exit 0; typecheck clean; 329 files, 6,103 passed.
- Docs checks (decision D13): registry, docs generator, capability matrix, journey manifest, `tools/docs/check.mjs` PASSED, `mvp-scope-reconciliation` 13 passed.

## Rules held
- Ledger immutability (drizzle/0106) never relaxed: corrections are reversals; mutable state lives in twin tables.
- RLS never relaxed: every new tenant table has the 0148 policy set, FORCE RLS and same-org composite FKs.
- No hard-coded account codes in `server/src/accounting` (a test enforces it). Money in integer halalas.
- No new dependency; `BASELINE.json`, `.env*` untouched. No government or payment endpoint called (REGISTER.md has a line per package).
- Finance roles are derived from the existing permission matrix (decision D20); no second matrix.

## Not verified
- CI: GitHub Actions has assigned no runners to this repository, so no CI result exists for these commits; the local tables above stand in. Vercel, CodeRabbit and ECC noise is explained in the PR body.
- No browser, axe, RTL or four-quadrant sweep of the new screens (Accounting tabs, Configuration, delivery desk panel, General Ledger).
- Odoo's real Arabic account-type labels need confirming against a real export.
- Real-world Odoo imports beyond the 186-row fixture.

## Known low items left as is
- F1-08: a `zzzz` group row finding, `customerKind` not following `isCompany`, phone matched as text.
- F1-09: the trial balance `balanced` flag for branch-scoped viewers reads partial data; the report's items CTE scans every visible posted line (check with `EXPLAIN` on a large org); favourites are per browser.
- Partners are read-only in Configuration (edited on the customer or vendor record); payment term lines are read-only.

## Recommended before Phase 2
1. Read the first genuine Actions run on `main` once runners return (#243 itself is merged); run the four-quadrant, axe and RTL sweeps on the new screens.
2. Run the Odoo import against a real customer export.
3. Per-record routes for customers and vendors so partner smart buttons can open the record.
