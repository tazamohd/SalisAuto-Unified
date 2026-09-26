<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — admin

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 8 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/staff` | admin:v | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/admin/staff` | admin:c | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | token | — | — | — | `server/src/routes/zatca.ts` |
| GET | `/api/v1/zatca/status` | admin:v | token | — | — | 1 | `server/src/routes/zatca.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
