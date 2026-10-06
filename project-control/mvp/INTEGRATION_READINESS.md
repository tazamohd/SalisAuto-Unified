# Integration readiness

Date: 2026-10-06

## Summary

The application has broad integration surfaces represented in code and registries, but external-provider production readiness is not established. Most provider paths are adapter/UI/contract ready rather than credentialed-live ready.

## Ready enough for MVP with local evidence

- Internal API repository surface: 306 data-backed screens and 0 mock-only / 0 no-backend in `STATUS.json`.
- RBAC matrix/admin route exists, but one route has untested endpoint evidence (`POST /api/v1/admin/rbac-matrix/bulk`).
- Backup restore drill record exists and `RB-12` passes.
- Audit logging and append-only audit protections are present in database migrations.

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
