<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — superadmin

**Status:** GENERATED · **Sources as of:** 2026-10-25 · 2 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/backup/drills` | superadmin:v | token | — | — | 1 | `server/src/routes/backup-drills.ts` |
| POST | `/api/v1/backup/drills` | superadmin:c | token | — | — | 1 | `server/src/routes/backup-drills.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
