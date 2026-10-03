<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — portalcustomer

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 4 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/marketplace` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
