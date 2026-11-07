# Finance build — decisions

Defaults from the handoff prompt (v1, 2026-11-04) plus decisions made during the build.
A row is added whenever the orchestrator picks between ambiguous readings; the pick is
the one closest to Odoo's behaviour.

| # | Decision | Chosen | Date |
|---|---|---|---|
| D1 | Partner model | One `partners` table; customers, suppliers, insurance providers and employees carry a non-null `partner_id`; existing rows backfilled. | 2026-11-04 |
| D2 | Default chart for new garages | Odoo Saudi localisation layout filled with garage accounts, bilingual. Garages leaving Odoo import their own chart (F1-08). | 2026-11-04 |
| D3 | Odoo version for import | Odoo 16, 17 and 18 CSV exports; technical and display account types; legacy "View" → account group. | 2026-11-04 |
| D4 | Inventory cost method | Average cost (Phase 2, F2-04). | 2026-11-04 |
| D5 | Credit limit | Warn only in Phase 1, at job-card open and invoice issue. | 2026-11-04 |
| D6 | Tamara / Tabby | Phase 2; shown disabled with label "phase 2" in Phase 1. | 2026-11-04 |
| D7 | On-account release | Fleet and insurer job cards: "On account" invoices the corporate partner's receivable and releases the gate pass without payment. D-221 stays on for everyone else. | 2026-11-04 |
| D8 | Security cleanup gate (§10.1) | Treated as closed: `DEF-001` closed 2026-10-01 on the owner's recorded decisions, `SECRET_ROTATION_LOG.json` has no pending rotations, `server/tests/env.test.ts` proves `AUTH_BYPASS` is dropped, the repository is private and the dump is off the `main` tip. The history purge remains an owner-accepted residual risk, not a gate. | 2026-11-07 |
| D9 | Working branch | The orchestrator commits accepted packages to `claude/salis-finance-orchestration-15fqve` (the branch this session was assigned) instead of `feat/finance-odoo`; one commit per package, message `finance(F1-0x): <title>`. | 2026-11-07 |
| D10 | Implementer sessions | Each package is built in its own cloud session (Opus 5.5 or Sonnet 5.5), which pushes a work branch `claude/finance-<id>-impl`; the orchestrator reviews, verifies locally, and squashes the accepted work onto the working branch. | 2026-11-07 |
| D11 | Account type values | `chart_of_accounts.type` keeps its current five class strings (`Assets`, `Liabilities`, `Equity`, `Revenue`, `Expense`) as the derived view; `account_type` holds Odoo's technical values (`asset_receivable`, `asset_cash`, … `off_balance`). The class is derived from `account_type` in the contract. | 2026-11-07 |
| D12 | Parallel finance PR #241 (`claude/eager-galileo-ab9gzn`, "Finance Phase 1: the ledger becomes writable") | **Decided by the owner 2026-11-07: #241 closed; this Odoo-model build proceeds on `main`.** #241 followed `docs/plans/FINANCE_ODOO_PARITY_PLAN.md` ("inherit Odoo's function, not its interface"), which contradicts this handoff's §1. F2-01 (manual entries, reversal) and F2-07 (lock dates) will lift its `routes/ledger.ts` and `fiscal_periods` where they fit the Odoo model. Migration numbers 0146+ are free for this build. | 2026-11-07 |
| D13 | Landing checklist for every package (process) | Before the `finance(F1-0x)` commit the orchestrator runs, in order: `npm run registry` (app), `node tools/docs/generate.mjs`, `node project-control/mvp/scripts/build-capability-matrix.mjs`, `node project-control/mvp/scripts/build-journey-manifest.mjs`, then `node tools/docs/check.mjs` and `app: npx vitest run tests/mvp-scope-reconciliation.test.ts`. Learned on F1-01, whose 14 new collection endpoints left the MVP scope ledger stale and the app gate red on CI, and again on F1-02, where `npm run registry` was skipped because no app code changed — but `TEST_STATUS.json` counts server spec files too, so every package runs it. | 2026-11-07 |
