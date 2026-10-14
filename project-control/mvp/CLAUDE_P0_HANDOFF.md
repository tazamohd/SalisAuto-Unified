# Claude P0 handoff

Date: 2026-10-06

## One-line status

Not certifiable. The repo has strong generated coverage and many green local checks, but current release gates are 6 PASS / 2 FAIL / 6 UNCHECKABLE.

## Hard blockers

1. Fix `RB-09`: dependency audit criticals.
   - Production criticals: `@capacitor/android`, `@capacitor/ios`.
   - Dev criticals: Vitest/Tinypool chain.
   - Acceptance: release-gate audit passes under current rule.

2. Fix `RB-11`: no FK cascades.
   - Files: `server/drizzle/0071_device_tokens_push.sql`, `server/src/db/schema.ts`, current Drizzle snapshots.
   - Acceptance: no `ON DELETE cascade` in schema scan; migration check green; release gates green.

3. Make server-suite gates decidable.
   - Gates: `RB-04`, `RB-05`, `RB-06`, `RB-07`, `RB-08`, `RB-14`.
   - Current local issue: suite timed out at 600s with restore/deploy failures visible.
   - Acceptance: full suite or deterministic shards complete under non-superuser `salis_app`, then release gates rerun.

4. Reconcile golden-path truth.
   - Checked-in registry says 23/23.
   - MVP evidence says 19/23 after a fresh run.
   - Acceptance: fresh run and generated artifacts agree.

## Do not do

- Do not claim release readiness from `BLOCKERS.json` open 0.
- Do not commit `server/d.key` without disposition.
- Do not overwrite generated release artifacts with prose-only status.
- Do not treat fixture Playwright success as live production certification.

## Top 10 next actions

1. Upgrade/remediate Capacitor and Vitest/Tinypool advisories; rerun npm audit and release gates.
2. Replace `ON DELETE cascade` on push notification tables with a policy-compliant lifecycle.
3. Add/adjust migration tests for user deletion/token preference retention.
4. Split server tests into release-gate shards so ETIMEDOUT cannot hide mapped gate status.
5. Resolve `backup-restore-drill.test.ts` and `deploy-migrate.test.ts` failures against Docker Postgres.
6. Fix `check-sw` CRLF parsing or normalize generated `dist/sw.js` line endings.
7. Re-run golden paths serially, then fix/disposition the four recorded failures.
8. Re-run `node tools/docs/check.mjs` in a quiet environment and record result.
9. Review the 214 NEEDS OWNERSHIP FIX capability rows and mark MVP-required subset.
10. Record owner countersignature only after release gates are 14/14 and named gaps are accepted.
