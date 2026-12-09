# Sprint 8 — integrations, ops and security evidence

**Last reviewed:** 2026-12-09
**Branch:** `claude/affectionate-clarke-2xajhj`
**Scope:** Sprint 8 of `SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`. The sprint asks for four things:

- every provider recorded honestly as unconfigured, mock, sandbox or live;
- observability, through the diagnostics endpoints;
- backup and restore evidence;
- red-team (security negative) evidence.

The rule is never to mark a provider live without proof. None is.

## What this sprint does and does not prove

Everything below ran on a **local stack**: Postgres 16.15 in this container, the non-owner `salis_app` role (FORCE RLS applies), and a seeded database migrated to 0179.

- **No staging, production, cloud account, bucket or provider sandbox was used, and none is claimed.**
- **No government, payment, SMS or email endpoint was called.**

## Integration readiness register

`INTEGRATION_READINESS.json` (machine-readable) and `INTEGRATION_READINESS.md` record 48 provider surfaces. For each one they give:

- its modes and the default mode;
- the live adapter, if any;
- the file and line where our code stops;
- what happens when it is unconfigured;
- whether it can fabricate a success, and what refuses that in production;
- credentials, webhook, retry, idempotency and tests;
- the evidence status.

| Measure | Count |
| --- | --- |
| Provider surfaces | 48 (MVP_REQUIRED 17, EXTERNAL_DEPENDENCY 9, POST_MVP 22) |
| Evidence: unit tests only | 37 |
| Evidence: none | 10 |
| Evidence: local drill | 1 (restore drill) |
| Evidence: sandbox or live | **0** |
| Marked live | **0** |

Every switch defaults to unconfigured. An unconfigured provider refuses:

- with 503 `external_dependency_unavailable`;
- or, behind a government port, with a localized `GovAccessNotConfigured`.

In neither case does it report a result that no provider produced. `docs/gov-access/REGISTER.md` has a Sprint 8 line naming the rows touched at the boundary (G-06, G-16, G-26, G-27, G-28, G-33).

## Production refuses mock transports

Ten surfaces could report a success that no provider produced, because a mock or log transport was selected:

- `PAYMENT_GATEWAY=mock` settles an invoice into the books;
- the mail and push mocks report "delivered";
- `ZATCA_MODE=mock` clears against a local fake;
- a logged one-time code signs a customer in.

Before this sprint, all of these were accepted under `NODE_ENV=production`.

- **The fix (commit `3e6a4e03`).** Boot now refuses each of them by name in production. The checks are `productionMockSwitches` in `server/src/integrations/config.ts` and the OTP transport check in `server/src/auth/config.ts`.
- **What is unchanged.** Development, test, and every CI and rehearsal lane (all `NODE_ENV=test`) behave as before.
- **Tests.** `server/tests/production-mock-refusal.test.ts`, 5 tests.
- **Docs.** `docs/19_SECURITY/SECURITY_ARCHITECTURE.md` gains the control and a threat-model row ("False provider success").

## Backup and restore

`npm run ops:restore-drill` ran against the seeded database `salis_live_s7b` and PASSED in 5.7 s.

- 327 tables are row-for-row equal.
- 324 tenant tables have FORCE RLS.
- 315 tables were probed as the app role: 0 cross-tenant rows.
- 180 journal entries are intact.

The tamper tests in `server/tests/backup-restore-drill.test.ts` (12 tests) prove that the drill fails when it should:

- a lost row;
- a lost FORCE RLS;
- a leaking policy;
- an extra policy;
- a lost journal entry;
- a dump role without bypass.

Details and caveats are in `BACKUP_RESTORE_READINESS.md`. The drill proves the procedure, not production backups. Off-host encrypted backup (`BACKUP_S3_*`, `BACKUP_ENCRYPTION_KEY`) and a separate drill target (`DRILL_TARGET_ADMIN_URL`) need the owner's cloud account.

## Security evidence

`SECURITY_EVIDENCE_GAPS.md` holds the per-gate detail and the open findings.

- **Passing:** RB-01, RB-08, RB-09, RB-10 and RB-12.
- **Failing:** RB-11, on 5 `ON DELETE CASCADE` foreign keys. This needs an owner decision:
  - migration 0111: `user_login_devices.user_id`;
  - migration 0114: four `application_id` keys to `garage_applications`. The fixture in `business-registration.test.ts` hard-deletes those rows.
- **Open findings, recorded and not fixed this sprint:**
  - the Moyasar webhook's `secret_token` mode does not bind the request body, and has no replay window;
  - no Sentry or OpenTelemetry exporter;
  - the WAF is not certified;
  - `REGISTER.md` carries duplicate G-16, G-17 and G-18 rows;
  - Vercel Security Review finding #13: fixed in migration 0179, but it must be closed in the Vercel dashboard.

## Gap found on the way, and fixed

| Gap | Fix |
| --- | --- |
| The stage card picker read page 1 of the job-card collection: the oldest 25 cards. Once those had left the floor, it showed no car still in the workshop. | `app/src/screens/workshop/StageCardPicker.tsx` now uses `useFloorJobs`, the floor board's own read: one full page per floor stage, with delivered and cancelled cards dropped. Errors go through `refusalText`. Pinned by `app/tests/workshop-stage-card-picker.test.tsx`: open cards, empty board, and an error that never shows the raw message. Commit `4f2e6c8b`. |

## Blocked on the owner

1. Provider credentials and sandbox accounts:
   - Moyasar;
   - Unifonic or Twilio;
   - the SMTP relay;
   - push.
   No provider can move past unit-test evidence without them.
2. **ZATCA Phase 2 onboarding** (EGS unit and CSID). Until then `ZATCA_MODE=off`, and Phase-1 invoices are still issued.
3. **Moyasar webhook HMAC.** Confirm the signing scheme with Moyasar before replacing `secret_token`; it is not guessed here.
4. **RB-11 cascades.** Keep, or convert to `RESTRICT`/soft delete.
5. **Cloud account.** A bucket for off-host backup and a separate restore-drill target.
6. **A staging database** for an environment-level restore and probe run.
7. **Vercel #13.** Close it in the Vercel dashboard.
8. **Cross-organization supplier trading** (from Sprint 7). This is an architecture decision.

## Commands and results

Recorded on 2026-12-09.

| Command | Result |
| --- | --- |
| `npm run ops:restore-drill --prefix server` (target `salis_live_s7b`) | PASSED, 5.7 s |
| `npx vitest run security isolation backup rls tenant` (server, local Postgres) | 266 passed |
| `npx vitest run diagnostics integration` boundary suites (server) | 82 passed |
| `npx vitest run production-mock-refusal` (server) | 5 passed |
| `npm run typecheck` (server) | clean |
| `npm run typecheck && npm test` (packages/contract) | clean; 277 passed |
| `npm run gates && npm run typecheck && npm test` (app) | gates exit 0; typecheck clean; 593 files, 8325 passed |
| `node project-control/release-gates.mjs` (CI database env, local Postgres `salis_test`, app role without BYPASSRLS) | **12 PASS, 1 FAIL, 1 UNCHECKABLE** (generated 2026-12-09T15:15Z). Server suite: 386 files, 5,893 tests, 5,892 passed, 0 failed, 1 skipped, 24 min. RB-11 FAIL: the 5 cascades above. RB-03 UNCHECKABLE: the golden-path record belonged to an older commit; it is re-measured in Sprint 9. npm audit: no high or critical in production dependencies (one high in server dev-only `vite` via `launch-editor`). Earlier the same day, two runs were discarded because my environment was wrong (too much of the API env in one, too little in the other); neither result was kept |
| `node tools/docs/generate.mjs` / `check.mjs` | PASSED |
