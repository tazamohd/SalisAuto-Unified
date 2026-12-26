<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — portaltech

**Status:** GENERATED · **Sources as of:** 2026-12-25 · 7 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/portal/technician/documentation` | portaltech:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/job-summary` | portaltech:v | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/parts` | portaltech:v | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/software` | portaltech:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/technician-profile/me` | portaltech:v | token | — | — | 2 | `server/src/routes/technician-profile.ts` |
| PATCH | `/api/v1/technician-profile/me` | portaltech:v | token | — | — | 2 | `server/src/routes/technician-profile.ts` |
| GET | `/api/v1/technician-profile/me/kpis` | portaltech:v | token | — | — | 1 | `server/src/routes/technician-kpis.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
