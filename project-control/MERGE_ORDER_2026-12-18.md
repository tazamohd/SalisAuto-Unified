# Merge order — open SalisAuto PRs (as of 18 Dec 2026)

Tazamohd's suggested order, with each precondition checked against GitHub on 2026-12-18.
Nothing here has been executed: no branch was merged, no PR was pushed. This is a plan.

Base: `tazamohd/SalisAuto-Unified`, `main` @ `070aacf41` (PR #523 merged 18 Dec 00:01Z).
Main CI is green on that commit (`50185062151` → success).

Merged since the start of this pass, so they are no longer open work: #519 (e2e race guards),
#520 (bulk-import template pack), #521 (orca config fixes), #522 (drop pr-report.yml), #523
(charter A108). #518 merged 17 Dec 22:00Z.

28 pull requests are open. The five below are the ones this order covers; the rest are older
stale branches (see "Also open" below).

## The order

### 1. #511 — `minimax/small-screens` (draft)
- **After the main merge.** The branch is `CONFLICTING/DIRTY` against main, so it needs main
  merged in and generated files regenerated before it can merge.
- **The comment fix is already on main.** `app/scripts/build-registry.mjs` on main already drops
  full-line `//` comments before `JSON.parse` (the `pickObject` filter), and main's
  `app/src/data/generated/rbac.ts` is byte-identical to the branch's copy (sha1 `359ae89bde06`).
  Simulating the parser against both files: PERMS 39 keys, SCREEN_MODULE 399 keys, ROLES 15,
  RBAC_UNGATED 102 — all parse. So the blocker #511 describes in its body ("`npm run registry`
  dies on a `//` comment") no longer reproduces once main is merged in.
- **Mind #494 on `server/src/auth/service.ts`.** Both branches patch that file. #511's hunks are
  at the import block and `createStaffUser` (~1708-1790); #494's are at ~1476 and ~1525
  (`duplicateOfId` filters). Different regions of the file, so the conflict is textual, not logical —
  but it must be resolved in favour of whichever merged first.

### 2. #509 — `glm/vat-and-statements` (draft)
- **Blocked on the export fixes.** The gate is not a branch you can name today: no open PR touches
  `app/src/lib/csv.ts`, `app/src/screens/accounting/ReportControls.tsx` (where `ExportPrintActions`
  lives), or `app/src/screens/finance/TaxManagement.tsx` on main. The only export-adjacent open
  work is #494's `server/tests/export.test.ts` (CSV phone formatting), which #509 does not read.
  Note for whoever picks this up: main's `ExportPrintActions` renders the Export button whenever
  `onExport` is passed, with no check of the `x` (export) grant — that is the audit gap FI13 /
  RP3 / RD5 / RA5 / RD3, and it is not fixed anywhere yet.
- #509 is `CONFLICTING/DIRTY` against main and needs main merged in.
- Its own red is stale: `Secrets and dependencies` failed 17 Dec 04:44Z because
  `packages/contract` still carried vite 8.3.5. PR #514 fixed that on main (vite 8.3.8), so the
  check goes green on the next run without any change to the branch.
- Reading #509's own body: it reads `GET /accounting/reports/trial-balance` and its service, which
  it says #496 owns. `taxReturn` does not call `invoiceSummary`, so #496's status-filter change
  does not move #509's VAT figures.

### 3. #518 — `autoclaw/e2e-mvp-scenarios` — **already merged**
- Merged 17 Dec 22:00:51Z as `0b573c635`. The CI step (`Seed the e2e organization`) landed with it,
  and main's CI on that commit is green. This item is done — drop it from the order.

### 4. #517 — `glm/bills-expenses-bank` (draft)
- **After GLM_PROMPT_2_UPDATED.** No such file exists on disk yet; the brief has to be written and
  the GLM agent has to run it before this PR is worth merging.
- **Renumber again at merge time.** The branch's journal puts `0185_expense_document_sequence` at
  position 182 and `0186_bank_account_opening_balance` at 183, while its files are named 0185/0186 —
  a deliberate "renumber at merge" placeholder. When main (which now holds 0182) is merged in, these
  become 0183 and 0184. `npm run check-migrations` fails on exactly those two lines today
  ("its number must match its position"), which is why `Server / Typecheck` is red.
- **Also blocked on a decision, not just the prompt:** task 1.8.2 is unresolved in the PR body
  (three ways forward for the owner's create right on expenses). No review comments exist yet.
- Red checks are otherwise stale: `Secrets and dependencies` is the vite 8.3.5 issue fixed by #514.

### 5. #510 and #516 — `minimax/parts-purchasing`, `minimax/terms-and-overdue`
- **After MINIMAX_PROMPT_3.** That file does not exist yet either.
- Neither carries a migration (#510 says "No migration"; #516 says the same), so neither needs a
  renumber.
- #510 and #516 both edit `app/tsconfig.json`, `app/vite.config.ts` and `app/vitest.config.ts` to
  add path aliases. #510 adds `@contract/procurement` and `@contract/rules/procurement`; #516 adds
  `@contract/rules/overdue`. They add lines in the same place in the same files, so they will
  conflict with each other — merge one, then merge main into the other and resolve by hand.
- #510 is red only on the stale `Secrets and dependencies` (vite). #516 has no failing checks.

## After each merge
Every remaining branch is `CONFLICTING/DIRTY` against main, so after each one lands:
1. Merge the new main into the others (never rebase a branch another agent is working on).
2. Regenerate: `npm run registry` and `node tools/docs/generate.mjs`. Stage the regenerated files by
   exact path — `npm run registry` over-generates and will pull in other agents' work.
3. Re-run `npm run gates`, `npm run typecheck`, `npm test` in `app/`, and the server and contract
   suites.

## Migrations — full map
`main` holds `0182_employee_cost_breakdown.sql` (journal position 182).

Sweep of every open PR's `server/drizzle/` against main: **27 open PRs, 24 pending migration
files**. Seven of them are the current wave and will renumber into 0183–0189; the other 17 sit on
two stale branches whose numbering predates main by years.

### Current wave — these renumber into 0183–0189

| PR | Branch | Migration file | Position | Renumbers to |
|---|---|---|---|---|
| #517 | glm/bills-expenses-bank | 0185_expense_document_sequence.sql | 182 | 0183 |
| #517 | glm/bills-expenses-bank | 0186_bank_account_opening_balance.sql | 183 | 0184 |
| #383 | feat/otp-passkey-pin-override | 0182_customer_signing_alternatives.sql | 182 | 0185 |
| #493 | claude/close-rb09-rb11-gates | 0182_rb11_fk_restrict.sql | 182 | 0186 |
| #494 | claude/identity-keys-vehicle-links | 0182_identity_keys_vehicle_links.sql | 182 | 0187 |
| #496 | claude/invoice-one-per-job-card | 0182_invoice_one_live_per_job_card.sql | 182 | 0188 |
| #512 | claude/protect-delivered-jobs-escalate-stuck | 0182_job_card_stage_clock.sql | 182 | 0189 |

The right-hand column is the order in this plan, not a fixed assignment — #493's own body says
it goes last and will renumber. Every one of these seven must be renumbered at merge.

### Stale branches — numbering predates main

| PR | Branch | Migration files | Note |
|---|---|---|---|
| #316 | claude/affectionate-clarke-2xajhj | 0173–0179 (7 files) | journal stops at 179; a whole series renumber |
| #325 | claude/admiring-hopper-p3dgyu | 0171–0180 (10 files) | same |

Neither is in this plan. If either is revived, it takes seven or ten more numbers from the top
and the next-free number moves again.

### Next free number

**0190** for new work — 0183 through 0189 are spoken for by the current wave above, and it must
still be written "renumber at merge". The rule 4 line in the three briefs now says exactly this.

The `check-migrations` gate compares each file's *number* against its *journal position*, so a
branch that renumbers its files but not its journal (or the reverse) fails with "its number must
match its position". That is why #517's `Server / Typecheck` is red today on exactly two lines.
