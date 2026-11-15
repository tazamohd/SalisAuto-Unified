# Integration readiness

Date: 2026-10-06

Reconciled: 2026-11-15 against commit `805b98d38459cf546873ada65c0cbc16a81849b5` plus uncommitted repairs in `.claude/worktrees/six-priority-20261114`

## Summary

The application has broad integration surfaces represented in code and registries, but external-provider production readiness is not established. Most provider paths are adapter/UI/contract ready rather than credentialed-live ready. The regenerated release report is **3 PASS / 4 FAIL / 7 UNCHECKABLE**, so this tree is not release-certifiable.

## Current local evidence

- Internal API repository surface: **336 data-backed screens and 0 mock-only / 0 no-backend** in the regenerated `STATUS.json` (464 capabilities total).
- Static app gates and typechecks passed, and the focused repair suite passed 70 tests; the full app suite remains red and is not a release pass.
- RBAC matrix/admin route exists, but one route has untested endpoint evidence (`POST /api/v1/admin/rbac-matrix/bulk`). Database-backed authorization and isolation tests did not run because PostgreSQL and credentials were unavailable.
- `RB-12` now fails: the last recorded backup restore drill is 40 days old, beyond the 30-day cadence. No new drill ran in this repair.
- Audit logging and append-only audit protections are present in database migrations, but migration execution and database enforcement remain unverified here.

## Not production-ready without external evidence

- Payment gateway: gateway tests exist, but production provider credentials and settlement reconciliation are not certified here.
- ZATCA: code and mock/sandbox scripts exist, but legal/production compliance is not certified.
- Insurance providers, Najm, Taqdeer, Moroor/Absher, Elm Ertah, Mojaz: no live contract/sandbox evidence in this lane.
- Observability providers: Sentry/metrics/alerts/RUM/synthetic checks absent or not wired in current evidence.
- CI remote status: not verified from this local lane.

## Integration sprint acceptance

- Produce a provider table with `owner`, `credential status`, `sandbox status`, `production status`, `test evidence`, and `release decision`.
- Mark each provider as `MVP_REQUIRED`, `POST_MVP`, or `EXTERNAL_DEPENDENCY`.
- No provider may be described as production-ready without a successful live or sandbox transaction/log from the appropriate environment.
