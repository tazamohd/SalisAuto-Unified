# Security evidence gaps

Date: 2026-12-09 (Sprint 8)
**Last reviewed:** 2026-12-09

## Passed or present

These are from the last full release-gates run, `project-control/RELEASE_GATES.json`.

- `RB-01`: PASS. No open P0.
- `RB-08`: PASS. Auth, isolation and security assertions pass under the non-superuser `salis_app` role.
- `RB-09`: PASS. npm audit finds 0 critical advisories in app, server and contract, and no high advisory reaches a production dependency without a written decision. No SAST or penetration test has been run.
- `RB-10`: PASS. gitleaks found 0 findings in the working tree and history, and CI secret scanning is configured.
- `RB-12`: PASS. The restore drill was re-run on 2026-12-09; see `BACKUP_RESTORE_READINESS.md`.
- RLS with FORCE is on all 324 tenant tables, and the drill's isolation probe saw 0 foreign rows across 315 tables.
- The audit log is append-only at the database: UPDATE, DELETE and TRUNCATE are refused even to the application role.
- `server/d.key` is gone from the tree and listed in `.gitignore` (line 54).

## Added in Sprint 8

- **Production refuses fabricated-success transports.**
  - `server/src/integrations/config.ts` throws at boot under `NODE_ENV=production` when any of these is `=mock`:
    - `PAYMENT_GATEWAY`, `PAYMENT_TOKENISER_TRANSPORT`
    - `MESSAGING_TRANSPORT`, `EMAIL_TRANSPORT`, `PUSH_TRANSPORT`
    - `OBD_TRANSPORT`, `VIN_SERVICE_TRANSPORT`, `TECDOC_TRANSPORT`, `VISION_QC_TRANSPORT`
    - `ZATCA_MODE`
  - `server/src/auth/config.ts` refuses `OTP_TRANSPORT=log` and `OTP_TRANSPORT=memory` in production.
  - Before this, a misconfigured production server could settle invoices into the books from a mock gateway and report SMS, email and push as delivered when nothing was sent.
  - Covered by `server/tests/production-mock-refusal.test.ts`. Every CI, rehearsal and e2e lane that uses these transports runs with `NODE_ENV=test`, so none of them breaks.
- **Security, isolation, backup, RLS and tenant suites re-run:** 18 files, 266 passed.

## Open security blockers

### `RB-11` FAIL: an owner decision is needed, not a code change

The schema scan finds 5 effective `ON DELETE CASCADE` foreign keys:

- `0111_auth_hardening.sql`, `user_login_devices.user_id`. This is a documented deliberate exception: device rows belong to the user.
- `0114_business_registration.sql`, four `application_id` foreign keys to `garage_applications`:
  - `organization_activities`
  - `organization_licences`
  - `organization_representatives`
  - `organization_verification_states`

The application only soft-deletes applications. But the fixture in `server/tests/business-registration.test.ts` hard-deletes, and it relies on the cascade.

The owner chooses one of:

1. Accept these as listed exceptions in the gate.
2. Approve a migration to `ON DELETE RESTRICT`, together with a fixture change.

## Additional findings, not blockers

- **Moyasar `secret_token` webhook mode does not bind the body.**
  - With `MOYASAR_WEBHOOK_VERIFY=secret_token`, the shared token is read from the JSON body (`server/src/integrations/payments.ts:307`). Anyone who learns the token can forge a body.
  - The HMAC mode (`x-moyasar-signature`) binds the body. Production should use HMAC if Moyasar offers it for the account.
  - This is an open question for the vendor; we do not guess their scheme.
- **No webhook replay window.**
  - Replays of the same event id are dropped by the unique `(provider, event_id)` index on `webhook_events`.
  - There is no timestamp tolerance, so a captured, validly signed event with a new id is not time-bounded.
- **Sentry and OpenTelemetry are absent.**
  - Errors go to structured logs.
  - `/metrics` needs `METRICS_TOKEN`.
  - `/diagnostics/observability` reports configuration only.
  - No alert has been proven to reach a person in a hosted environment.
- **WAF and rate-limit posture** of the hosted deployment is not certified from repository evidence.
- **`docs/gov-access/REGISTER.md`** carries duplicate rows for G-16, G-17 and G-18. These are bookkeeping and are noted in the register.
- **Vercel Security Review** keeps reporting open finding #13 on the PR. The code fix shipped in migration 0179; the finding must be closed in the Vercel dashboard by someone with access.

## Acceptance for the security sprint

- `RB-09`, `RB-10` and `RB-12` remain PASS.
- `RB-11` PASS, or a written owner exception for the five cascades above.
- The server suite completes under the non-superuser app role (it does: see `RB-08`).
- Moyasar runs in HMAC mode in production, or the risk is accepted in writing.
