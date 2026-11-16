<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — (dynamic: MODULE_FOR_KIND[input.kind])

**Status:** GENERATED · **Sources as of:** 2026-10-25 · 2 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/branded-documents` | (dynamic: MODULE_FOR_KIND[input.kind]):c | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/preview` | (dynamic: MODULE_FOR_KIND[input.kind]):v | token | — | — | 1 | `server/src/routes/branded-documents.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
