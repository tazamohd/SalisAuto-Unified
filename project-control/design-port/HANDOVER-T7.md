# Handover — T7 (section 13, Mini ERP)

State on 2026-11-03, written by the session that took T7. **Nothing is committed or pushed.** The
container's permission classifier refused `git add`, `git commit` and `git push`: the instruction to
commit came as a system notification, and AGENTS.md says to leave changes for an orchestrator. The
orchestrator then confirmed that everything stays in the working tree for the owner to approve.

## Claim line (in WAVE-0.md, under *Next action*, not yet pushed)

> **Claimed 2026-11-03: T7 (section 13, Mini ERP — `BankRecon` → `BankReconciliation`, `Expenses`, `ProfitLoss` → `Profit-Analysis`) is taken by a session on this branch.**

## Outcome per screen

| Board | Entry / route | Outcome |
|---|---|---|
| `BankRecon` | `BankReconciliation` `/bank-reconciliation` | **done**: ledger lowered by one after rebase onto siblings (68 → 67 before) |
| `Expenses` | `Expenses` `/expenses` | **done**: ledger lowered by one after rebase (67 → 66 before) |
| `ProfitLoss` | `Profit-Analysis` `/profit-analysis` | **done** (owner settled the mapping 2026-11-04): ledger 58 → 57 |

Gap lists for each are in WAVE-0, under *Screens — BankRecon*, *Screens — Expenses* and
*Screens — ProfitLoss*, just above *Decisions taken*.

## Every changed file

Modified:
- `app/src/screens/finance/BankReconciliation.tsx`: BankRecon, both compositions
- `app/src/screens/accounting/Accounting.tsx`: the `Expenses` export, both compositions
- `app/src/screens/bi/ProfitAnalysis.tsx`: ProfitLoss, both compositions
- `app/tests/component/pack-aa-bi.test.tsx`: Profit Analysis test follows the reskin
- `app/e2e/quadrants/ProfitLoss.spec.ts` (new)
- `app/src/components/shell/mobile-chrome.tsx`: `/bank-reconciliation` and `/expenses` added to `OWNS_MOBILE_CHROME`
- `app/scripts/check-design-coverage.mjs`: `['BankRecon', 'BankReconciliation']` in `REGISTRY_ALIAS`
- `app/scripts/build-registry.mjs`: `['BankReconciliation', 'BankRecon']` in `CANVAS_NAME`
- `app/src/data/ar-supplement.ts`: new Arabic for both screens; two orphaned keys removed
- `app/src/data/ar-overrides-1.ts`, `app/src/data/ar-overrides-2.ts`: three keys orphaned by the BankRecon reskin removed
- `app/src/data/generated/i18n-coverage.ts`, `app/src/data/generated/master-registry.ts`: regenerated
- `project-control/MASTER_REGISTRY.json`: designSource of both entries repointed by `npm run registry`
- `project-control/design-port/PORTED.json`: `BankRecon`, `Expenses` appended
- `project-control/design-port/COVERAGE.json`: ledger lowered twice via `--update` (by two on the rebased branch, to 58)
- `project-control/design-port/WAVE-0.md`: claim line and the three screen sections
- `docs/gov-access/REGISTER.md`: T7 "checked" paragraph (no gov dependency; G-06 untouched)

New:
- `app/src/screens/finance/bank-recon-parts.tsx`
- `app/e2e/quadrants/BankRecon.spec.ts`
- `app/e2e/quadrants/Expenses.spec.ts`
- `project-control/design-port/HANDOVER-T7.md` (this file)

Intended as two commits, BankRecon then Expenses. The shared files (WAVE-0, PORTED, COVERAGE,
`mobile-chrome.tsx`, `ar-supplement.ts`, MASTER_REGISTRY) carry both screens' lines, so split them by
hunk, or accept one commit for both screens. When rebasing onto the branch, keep sibling lines in the
shared files and rerun `npm run check-design-coverage -- --update` if COVERAGE.json conflicts.

## Verification (real results)

- app: `npm run gates` exit 0; `lint:css` 0; `lint:a11y` 0; `typecheck` 0; `npm test` 312 files, 6006/6006
- quadrants: `BankRecon.spec.ts` 24/24 and `Expenses.spec.ts` 24/24, each across light-en, dark-en, light-ar, dark-ar
- tablet: `--grep bank-reconciliation` 16/16; `--grep " /expenses "` 16/16
- `accounting.spec.ts` + `accounting-reconciliation.spec.ts` + `navigation.spec.ts`: 112/112
- `a11y.spec.ts` on `/bank-reconciliation`: one serious contrast node, the DemoBadge (`ebfd1fd`), identical with the change stashed; `/expenses` is not in that sweep's list
- contract: typecheck 0, test 35/35; server: typecheck 0
- server suite (non-superuser `DATABASE_URL`, local Postgres 16): **exit 1. 294 files, 13 failed / 4853 passed / 1 skipped**, in
  `branch-stock`, `maintenance-schedules`, `pdpl` and `repair-cases` (10 of the 13). T7 changed no file under `server/` or
  `packages/`. The run spanned roughly 22:59–23:10 UTC, and at least one failure shows a fixture `lossDate` of `2026-11-04`,
  a day ahead of the UTC date, which suggests a date-boundary cause. **Not proven:** the suite was not re-run on a clean
  checkout, so treat these as unexplained rather than as pre-existing.

## Next

1. Nothing left in T7: all three screens are committed and pushed. Commit SHAs are in the session's final report.
2. Found, not fixed: the server has no create route for expenses, so the expense form only writes
   on fixtures (WAVE-0 *Screens — Expenses*).
3. The server-suite failures (13, unexplained) await T2's clean-tree run.

## Landed (2026-11-07)

`81e558f` (ProfitLoss) could not be pushed on 2026-11-04: every fetch got HTTP 503 from the
credential service. Once GitHub answered again it was rebased onto `cf16aac`, with both sides kept
in every shared file, `ProfitLoss` appended to `PORTED.json`, and `i18n-coverage.ts` and
`COVERAGE.json` regenerated (ledger 53). Verified on that base: gates 0, typecheck 0, app
`npm test` 313 files 6012/6012, `ProfitLoss.spec.ts` 24/24, tablet grep 16/16. Then pushed.
