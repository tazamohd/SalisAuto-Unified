# P0 blockers - MVP P0 lane

Date: 2026-10-06

This file tracks release/MVP blockers found by current evidence. It is separate from `project-control/BLOCKERS.json`, which is generator-owned and currently reports open 0.

## B-P0-01 - Dependency security gate is red

Status: OPEN
Gate: `RB-09`
Severity: P0
Owner: App/security owner

Evidence:

- `project-control/RELEASE_GATES.json` reports `RB-09` FAIL.
- App audit includes 4 critical advisories and 6 high advisories.
- Production criticals include `@capacitor/android` and `@capacitor/ios`.
- Dev criticals include the Vitest/Tinypool chain.

Acceptance:

- Upgrade or otherwise remediate affected dependencies.
- Re-run `node project-control/release-gates.mjs`.
- `RB-09` must PASS with no production high/critical and no critical advisory anywhere under the current gate rule.

## B-P0-02 - Data-loss gate is red on database cascades

Status: OPEN
Gate: `RB-11`
Severity: P0
Owner: Database/security owner

Evidence:

- `project-control/RELEASE_GATES.json` reports `RB-11` FAIL.
- `server/drizzle/0071_device_tokens_push.sql` has two `ON DELETE cascade` FKs.
- `server/src/db/schema.ts` has matching Drizzle `onDelete: 'cascade'` references for `device_tokens.user_id` and `notification_preferences.user_id`.

Acceptance:

- Decide whether these user-owned rows may be hard-deleted by cascade. Current release policy says no FK cascade.
- If policy remains no cascade, replace with restrict/no-action plus explicit soft-delete or cleanup flow.
- Add/adjust migration safely; do not rewrite applied history without an explicit migration policy decision.
- Re-run migration check and release gates; `RB-11` must PASS.

## B-P0-03 - Server-suite release gates are uncheckable locally

Status: OPEN
Gates: `RB-04`, `RB-05`, `RB-06`, `RB-07`, `RB-08`, `RB-14`
Severity: P0 for certification, P1 for implementation
Owner: Server QA / environment owner

Evidence:

- Release-gate artifact records server-suite-backed gates as UNCHECKABLE.
- Direct server suite attempt reached Vitest but timed out after 600s.
- Visible failures before timeout: `deploy-migrate.test.ts` and `backup-restore-drill.test.ts`.

Acceptance:

- Verify DB env and role credentials for Docker Postgres 55432.
- Run full server suite to completion or split into deterministic shards.
- Feed a successful suite run into release gates.
- All six server-backed gates must become PASS.

## B-P0-04 - Golden-path truth is inconsistent

Status: OPEN
Severity: P0 for MVP confidence
Owner: App QA owner

Evidence:

- `STATUS.json` / release gates still report 23/23 golden paths passing.
- `MVP_GAPS.json` records a fresh measured run with 19/23 passing and four desktop failures.

Acceptance:

- Re-run golden paths in a quiet environment, preferably serial for resource-sensitive specs.
- Fix or disposition customer portal, inventory consumption, insurance claim timeout, and inventory receiving resource crash.
- Regenerate `GOLDEN_PATHS.json`, `STATUS.json`, and release docs from the same run.
